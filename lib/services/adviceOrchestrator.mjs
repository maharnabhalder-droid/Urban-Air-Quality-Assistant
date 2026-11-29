/** Request orchestrators for /api/advice and /api/followup with unified error mapping. */

import { DISCLAIMER_TEXT, HTTP_STATUS } from "../config/constants.mjs";
import {
  ConfigurationError,
  RateLimitError,
  UpstreamError,
  ValidationError,
  toHttpResponse,
} from "../errors/appErrors.mjs";
import { AdviceRequestSchema, FollowUpRequestSchema } from "../schemas/adviceSchemas.mjs";
import { logEvent } from "../utils/logger.mjs";
import { adviceLimiter, followupLimiter } from "../utils/rateLimit.mjs";
import { answerFollowUp, enrichAdviceWithImpacts, generateAdvice } from "./advisorService.mjs";
import { fetchAirQuality } from "./airService.mjs";
import { getFallbackAdvice } from "./fallbackService.mjs";

/**
 * Shared orchestration wrapper: rate-limit -> Zod validate -> fetch AQI -> run AI with fallback.
 * @param {{ limiter: { isLimited: (ip: string) => boolean }, rateLimitMsg: string, schema: import("zod").ZodTypeAny, validationMsg: string, rawBody: unknown, clientIp: string, fetchAir: typeof fetchAirQuality, runAi: (airQuality: object, data: any) => Promise<object>, buildFallback: (airQuality: object, data: any) => object }} opts
 * @returns {Promise<{ status: number, body: object }>}
 */
async function runOrchestratedRequest({
  limiter,
  rateLimitMsg,
  schema,
  validationMsg,
  rawBody,
  clientIp,
  fetchAir,
  runAi,
  buildFallback,
}) {
  try {
    if (limiter.isLimited(clientIp)) throw new RateLimitError(rateLimitMsg);
    const parsed = schema.safeParse(rawBody);
    if (!parsed.success) throw new ValidationError(validationMsg);

    const airQuality = await fetchAir(parsed.data);
    try {
      const body = await runAi(airQuality, parsed.data);
      return { status: HTTP_STATUS.OK, body };
    } catch (aiErr) {
      if (aiErr instanceof ConfigurationError || aiErr instanceof UpstreamError) {
        logEvent("warn", "ai_degraded_fallback", { reason: aiErr.name });
        return { status: HTTP_STATUS.OK, body: buildFallback(airQuality, parsed.data) };
      }
      throw aiErr;
    }
  } catch (err) {
    return toHttpResponse(err);
  }
}

/**
 * Handle POST /api/advice: rate limit, validate, fetch live AQI, and generate or fall back.
 * @param {unknown} rawBody
 * @param {string} [clientIp]
 * @param {{ fetchAirQuality?: typeof fetchAirQuality, generateAdvice?: typeof generateAdvice }} [deps]
 * @returns {Promise<{ status: number, body: object }>}
 */
export async function handleAdviceRequest(
  rawBody,
  clientIp = "unknown",
  deps = { fetchAirQuality, generateAdvice },
) {
  return runOrchestratedRequest({
    limiter: adviceLimiter,
    rateLimitMsg: "Too many requests. Please wait a minute before trying again.",
    schema: AdviceRequestSchema,
    validationMsg: "Invalid location or lifestyle profile.",
    rawBody,
    clientIp,
    fetchAir: deps.fetchAirQuality,
    runAi: async (airQuality, data) => ({
      air_quality: airQuality,
      advice: await deps.generateAdvice(airQuality, data.profile),
      degraded: false,
      disclaimer: DISCLAIMER_TEXT,
    }),
    buildFallback: (airQuality, data) => ({
      air_quality: airQuality,
      advice: enrichAdviceWithImpacts(getFallbackAdvice(airQuality, data.profile)),
      degraded: true,
      disclaimer: DISCLAIMER_TEXT,
    }),
  });
}

/**
 * Handle POST /api/followup: rate limit, validate, reuse AQI context, and answer or fall back.
 * @param {unknown} rawBody
 * @param {string} [clientIp]
 * @param {{ fetchAirQuality?: typeof fetchAirQuality, answerFollowUp?: typeof answerFollowUp }} [deps]
 * @returns {Promise<{ status: number, body: object }>}
 */
export async function handleFollowUpRequest(
  rawBody,
  clientIp = "unknown",
  deps = { fetchAirQuality, answerFollowUp },
) {
  return runOrchestratedRequest({
    limiter: followupLimiter,
    rateLimitMsg: "Too many follow-up questions. Please wait a minute.",
    schema: FollowUpRequestSchema,
    validationMsg: "Invalid follow-up question or profile.",
    rawBody,
    clientIp,
    fetchAir: deps.fetchAirQuality,
    runAi: async (airQuality, data) => ({
      answer: await deps.answerFollowUp(airQuality, data.profile, data.question, data.history),
    }),
    buildFallback: (airQuality) => ({
      answer:
        `AI follow-up is temporarily unavailable. With ${airQuality.category} air today, ` +
        `prioritize ${airQuality.best_window} for outdoor errands and keep windows sealed during ${airQuality.avoid_window}.`,
      degraded: true,
    }),
  });
}
