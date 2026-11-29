export const GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_MAX_OUTPUT_TOKENS = 2048;
export const GEMINI_TEMPERATURE = 0.4;

export const HTTP_TIMEOUT_MS = 10_000;
export const AI_TIMEOUT_MS = 20_000;

export const AQI_CACHE_TTL_MS = 10 * 60 * 1000;
export const ADVICE_CACHE_TTL_MS = 30 * 60 * 1000;
export const CITY_SEARCH_CACHE_TTL_MS = 60 * 60 * 1000;
export const MAX_CACHE_ENTRIES = 256;

export const RATE_LIMIT_REQUESTS = 20;
export const CITY_RATE_LIMIT_REQUESTS = 30;
export const FOLLOWUP_RATE_LIMIT_REQUESTS = 10;
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const MAX_BODY_BYTES = 4096;

export const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
export const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

export function getGeminiApiKey() {
  return (process.env.GEMINI_API_KEY || "").trim();
}
