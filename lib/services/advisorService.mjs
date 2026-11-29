/** Gemini AI advisor service for structured smog plans and scoped follow-up Q&A. */

import { GoogleGenAI } from "@google/genai";
import {
  ADVICE_CACHE_TTL_MS,
  AI_TIMEOUT_MS,
  FOLLOWUP_CACHE_TTL_MS,
  GEMINI_API_VERSION,
  GEMINI_FOLLOWUP_MAX_TOKENS,
  GEMINI_MAX_OUTPUT_TOKENS,
  GEMINI_MODEL,
  GEMINI_TEMPERATURE,
  GEMINI_THINKING_BUDGET,
  MAX_CACHE_ENTRIES,
  MAX_HISTORY_ITEMS,
  getGeminiApiKey,
} from "../config/constants.mjs";
import { ConfigurationError, UpstreamError } from "../errors/appErrors.mjs";
import { AdviceSectionsSchema } from "../schemas/adviceSchemas.mjs";
import { createTtlCache } from "../utils/cache.mjs";
import {
  FOLLOWUP_SYSTEM_INSTRUCTION,
  RESPONSE_SCHEMA,
  SYSTEM_INSTRUCTION,
  buildCacheKey,
  buildUserPrompt,
  enrichAdviceWithImpacts,
  sanitizePromptText,
} from "./advisorPrompts.mjs";

export { buildCacheKey, buildUserPrompt, enrichAdviceWithImpacts, sanitizePromptText };

const adviceCache = createTtlCache({ ttlMs: ADVICE_CACHE_TTL_MS, maxEntries: MAX_CACHE_ENTRIES });
const followupCache = createTtlCache({
  ttlMs: FOLLOWUP_CACHE_TTL_MS,
  maxEntries: MAX_CACHE_ENTRIES,
});
let cachedClientKey = "";
let cachedClient = null;

/** Clear AI advice and follow-up caches (for tests). @returns {void} */
export function clearAdviceCache() {
  adviceCache.clear();
  followupCache.clear();
}

/**
 * Return a lazy singleton GoogleGenAI client.
 * @returns {GoogleGenAI}
 * @throws {ConfigurationError}
 */
function getGenAiClient() {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new ConfigurationError("GEMINI_API_KEY is not configured on the server.");
  }
  if (!cachedClient || cachedClientKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey, apiVersion: GEMINI_API_VERSION });
    cachedClientKey = apiKey;
  }
  return cachedClient;
}

async function callGeminiWithTimeout(ai, params) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    return await ai.models.generateContent({
      ...params,
      config: { ...params.config, abortSignal: controller.signal },
    });
  } catch {
    if (controller.signal.aborted) {
      throw new UpstreamError("The AI advisor timed out. Please try again.");
    }
    throw new UpstreamError("Unable to generate guidance right now.");
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Generate, validate, and impact-enrich structured smog advice with 30-min caching.
 * @param {object} airQuality
 * @param {object} profile
 * @param {{ getClient?: () => any }} [deps]
 * @returns {Promise<object>}
 * @throws {ConfigurationError | UpstreamError}
 */
export async function generateAdvice(airQuality, profile, deps = {}) {
  const key = buildCacheKey(airQuality, profile);
  const cached = adviceCache.get(key);
  if (cached) return cached;

  const ai = (deps.getClient || getGenAiClient)();
  const response = await callGeminiWithTimeout(ai, {
    model: GEMINI_MODEL,
    contents: buildUserPrompt(airQuality, profile),
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
      maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
      temperature: GEMINI_TEMPERATURE,
      thinkingConfig: { thinkingBudget: GEMINI_THINKING_BUDGET },
    },
  });

  const rawText = (response?.text || "").trim();
  if (!rawText) throw new UpstreamError("The AI advisor returned an empty response.");

  let parsed;
  try {
    parsed = AdviceSectionsSchema.parse(JSON.parse(rawText));
  } catch {
    throw new UpstreamError("The AI advisor returned an unexpected format.");
  }

  const enriched = enrichAdviceWithImpacts(parsed);
  adviceCache.set(key, enriched);
  return enriched;
}

/**
 * Answer a scoped follow-up question reusing live AQI and profile context (10-min cached).
 * @param {object} airQuality
 * @param {object} profile
 * @param {string} question
 * @param {Array<{ role: string, text: string }>} [history]
 * @param {{ getClient?: () => any }} [deps]
 * @returns {Promise<string>}
 * @throws {ConfigurationError | UpstreamError}
 */
export async function answerFollowUp(airQuality, profile, question, history = [], deps = {}) {
  const cleanQuestion = sanitizePromptText(question);
  const cacheKey = `${buildCacheKey(airQuality, profile)}|q:${cleanQuestion.toLowerCase()}`;
  if (history.length === 0) {
    const cached = followupCache.get(cacheKey);
    if (cached) return cached;
  }

  const ai = (deps.getClient || getGenAiClient)();
  const recent = history
    .slice(-MAX_HISTORY_ITEMS)
    .map((m) => `${m.role}: ${sanitizePromptText(m.text)}`)
    .join("\n");
  const prompt =
    `${buildUserPrompt(airQuality, profile)}\n` +
    (recent ? `<recent_chat>\n${recent}\n</recent_chat>\n` : "") +
    `<user_question>\n${cleanQuestion}\n</user_question>`;

  const response = await callGeminiWithTimeout(ai, {
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction: FOLLOWUP_SYSTEM_INSTRUCTION,
      maxOutputTokens: GEMINI_FOLLOWUP_MAX_TOKENS,
      temperature: GEMINI_TEMPERATURE,
      thinkingConfig: { thinkingBudget: GEMINI_THINKING_BUDGET },
    },
  });

  const answer = (response?.text || "").trim();
  if (!answer) throw new UpstreamError("The AI advisor returned an empty response.");
  if (history.length === 0) followupCache.set(cacheKey, answer);
  return answer;
}
