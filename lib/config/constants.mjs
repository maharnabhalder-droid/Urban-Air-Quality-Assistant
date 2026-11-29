/** Single source of truth for application constants, thresholds, and HTTP codes. */

export { AQI_BANDS, selectAqiBand } from "./aqiBands.mjs";

export const GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_API_VERSION = "v1beta";
export const GEMINI_MAX_OUTPUT_TOKENS = 2048;
export const GEMINI_FOLLOWUP_MAX_TOKENS = 320;
export const GEMINI_TEMPERATURE = 0.4;
export const GEMINI_THINKING_BUDGET = 0;

export const HTTP_TIMEOUT_MS = 10_000;
export const AI_TIMEOUT_MS = 20_000;
export const ADVICE_FETCH_TIMEOUT_MS = 25_000;
export const GEOLOCATION_TIMEOUT_MS = 8_000;
export const LOADING_ROTATE_MS = 1_700;
export const DEBOUNCE_DELAY_MS = 250;
export const REVOKE_URL_DELAY_MS = 1_000;

export const AQI_CACHE_TTL_MS = 10 * 60 * 1000;
export const ADVICE_CACHE_TTL_MS = 30 * 60 * 1000;
export const FOLLOWUP_CACHE_TTL_MS = 10 * 60 * 1000;
export const CITY_SEARCH_CACHE_TTL_MS = 60 * 60 * 1000;
export const MAX_CACHE_ENTRIES = 256;

export const RATE_LIMIT_REQUESTS = 20;
export const CITY_RATE_LIMIT_REQUESTS = 30;
export const FOLLOWUP_RATE_LIMIT_REQUESTS = 10;
export const HEALTH_RATE_LIMIT_REQUESTS = 120;
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const MAX_RATE_LIMIT_BUCKETS = 2048;
export const MAX_BODY_BYTES = 4096;

export const CITY_MIN_LENGTH = 2;
export const CITY_MAX_LENGTH = 80;
export const NOTE_MAX_LENGTH = 160;
export const FOLLOWUP_MIN_LENGTH = 2;
export const FOLLOWUP_MAX_LENGTH = 200;
export const MAX_HISTORY_ITEMS = 4;
export const MAX_SUGGESTIONS_PER_SECTION = 5;

export const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
export const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
export const GEOCODE_SINGLE_COUNT = "1";
export const GEOCODE_HOMONYM_COUNT = "5";
export const GEOCODE_SEARCH_COUNT = "10";
export const COORD_MATCH_TOLERANCE_DEG = 0.1;
export const COORD_DECIMALS = 2;

export const STAGNANT_WIND_KMH = 6;
export const STAGNANT_HUMIDITY_PCT = 75;
export const STAGNANT_TEMP_C = 12;
export const DEFAULT_WIND_KMH = 10;
export const DEFAULT_HUMIDITY_PCT = 50;
export const DEFAULT_TEMP_C = 20;

export const AQI_BUCKET_SIZE = 25;
export const ALERT_AQI_THRESHOLD = 100;
export const MAX_GAUGE_AQI = 350;
export const GAUGE_RADIUS = 76;
export const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;
export const MAX_COMBINED_PM25_REDUCTION = 0.8;
export const CADR_CFM_PER_SQFT = 0.65;
export const DEFAULT_ROOM_SQFT = 150;
export const MIN_ROOM_SQFT = 80;
export const MAX_ROOM_SQFT = 400;
export const ROOM_SQFT_STEP = 10;

export const HTTP_STATUS = Object.freeze({
  OK: 200,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
});

export const DISCLAIMER_TEXT =
  "General environmental guidance only, not medical advice. " +
  "Consult a healthcare professional for respiratory symptoms or medical decisions.";

export const ADVICE_SECTIONS = [
  { key: "daily_routines", label: "Daily Routines", icon: "routines" },
  { key: "indoor_hacks", label: "Indoor Air Hacks", icon: "indoor" },
  { key: "sustainable_alternatives", label: "Sustainable Alternatives", icon: "sustainable" },
];

export const LOADING_MESSAGES = [
  "Reading the sky...",
  "Checking winter winds...",
  "Sealing the gaps...",
  "Tailoring your family plan...",
];

/**
 * Read the Gemini API key from the server environment.
 * @returns {string}
 */
export function getGeminiApiKey() {
  return (process.env.GEMINI_API_KEY || "").trim();
}
