/** Open-Meteo HTTP client for geocoding, city search, and air quality payloads. */

import {
  AIR_QUALITY_URL,
  CITY_MIN_LENGTH,
  CITY_SEARCH_CACHE_TTL_MS,
  COORD_DECIMALS,
  GEOCODE_HOMONYM_COUNT,
  GEOCODE_SEARCH_COUNT,
  GEOCODE_SINGLE_COUNT,
  GEOCODING_URL,
  HTTP_TIMEOUT_MS,
  MAX_CACHE_ENTRIES,
} from "../config/constants.mjs";
import { NotFoundError, UpstreamError } from "../errors/appErrors.mjs";
import { createTtlCache } from "../utils/cache.mjs";

const citySearchCache = createTtlCache({
  ttlMs: CITY_SEARCH_CACHE_TTL_MS,
  maxEntries: MAX_CACHE_ENTRIES,
});

/** Clear the city/geocoding cache (for tests). @returns {void} */
export function clearCitySearchCache() {
  citySearchCache.clear();
}

/**
 * Shared Open-Meteo JSON fetch helper with timeout and normalized UpstreamError.
 * @param {string} url
 * @param {string} errorMessage
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<any>}
 * @throws {UpstreamError}
 */
export async function fetchOpenMeteoJson(url, errorMessage, fetchImpl = fetch) {
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
    if (!response.ok) {
      throw new UpstreamError(`Upstream request failed (${response.status}).`);
    }
    return await response.json();
  } catch (err) {
    if (err instanceof UpstreamError) throw err;
    throw new UpstreamError(errorMessage);
  }
}

/**
 * Pick the geocoding result closest to targetCoords, or the first result.
 * @param {any[]} results
 * @param {{ latitude: number, longitude: number } | null} targetCoords
 * @returns {any}
 */
function pickClosestResult(results, targetCoords) {
  if (!targetCoords || results.length <= 1) return results[0];
  let best = results[0];
  let bestDist = Infinity;
  for (const candidate of results) {
    const dist =
      Math.abs(Number(candidate.latitude) - targetCoords.latitude) +
      Math.abs(Number(candidate.longitude) - targetCoords.longitude);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

/**
 * Search cities starting with query and format each as "City, State" (cached 1h).
 * @param {string} query
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<Array<{ name: string, state: string | null, country: string | null, latitude: number, longitude: number, label: string }>>}
 * @throws {UpstreamError}
 */
export async function searchCities(query, fetchImpl = fetch) {
  const cleaned = String(query || "").trim();
  if (cleaned.length < CITY_MIN_LENGTH) return [];

  const cacheKey = `search:${cleaned.toLowerCase()}`;
  const cached = citySearchCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL(GEOCODING_URL);
  url.searchParams.set("name", cleaned);
  url.searchParams.set("count", GEOCODE_SEARCH_COUNT);
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const payload = await fetchOpenMeteoJson(
    url.toString(),
    "Unable to reach the location lookup service.",
    fetchImpl,
  );

  const prefix = cleaned.toLowerCase();
  const seen = new Set();
  const suggestions = [];

  for (const match of Array.isArray(payload?.results) ? payload.results : []) {
    const name = String(match?.name || "").trim();
    if (!name || !name.toLowerCase().startsWith(prefix)) continue;

    const state = match?.admin1 ? String(match.admin1).trim() : null;
    const country = match?.country ? String(match.country).trim() : null;
    const label = state ? `${name}, ${state}` : country ? `${name}, ${country}` : name;
    const dedupeKey = `${label}|${country || ""}`.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    suggestions.push({
      name,
      state,
      country,
      latitude: Number(Number(match.latitude).toFixed(COORD_DECIMALS)),
      longitude: Number(Number(match.longitude).toFixed(COORD_DECIMALS)),
      label,
    });
  }

  citySearchCache.set(cacheKey, suggestions);
  return suggestions;
}

/**
 * Resolve a city name to canonical name, country, and rounded coordinates (cached 1h).
 * @param {string} city
 * @param {typeof fetch} [fetchImpl]
 * @param {{ latitude: number, longitude: number } | null} [targetCoords]
 * @returns {Promise<{ locationName: string, country: string | null, latitude: number, longitude: number }>}
 * @throws {NotFoundError | UpstreamError}
 */
export async function geocodeCity(city, fetchImpl = fetch, targetCoords = null) {
  const cacheKey = targetCoords
    ? `geo:${city.toLowerCase()}:${targetCoords.latitude.toFixed(1)}:${targetCoords.longitude.toFixed(1)}`
    : `geo:${city.toLowerCase()}`;
  const cached = citySearchCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL(GEOCODING_URL);
  url.searchParams.set("name", city);
  url.searchParams.set("count", targetCoords ? GEOCODE_HOMONYM_COUNT : GEOCODE_SINGLE_COUNT);
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const payload = await fetchOpenMeteoJson(
    url.toString(),
    "Unable to reach the location lookup service.",
    fetchImpl,
  );

  const results = payload?.results;
  if (!Array.isArray(results) || results.length === 0) {
    throw new NotFoundError(`Could not find a city matching '${city}'.`);
  }

  const match = pickClosestResult(results, targetCoords);
  const resolved = {
    locationName: String(match.name || city),
    country: match.country ? String(match.country) : null,
    latitude: Number(Number(match.latitude).toFixed(COORD_DECIMALS)),
    longitude: Number(Number(match.longitude).toFixed(COORD_DECIMALS)),
  };
  citySearchCache.set(cacheKey, resolved);
  return resolved;
}

/**
 * Fetch current and 24-hour Open-Meteo air quality data for rounded coordinates.
 * @param {number} lat
 * @param {number} lon
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<any>}
 * @throws {UpstreamError}
 */
export async function fetchAirQualityPayload(lat, lon, fetchImpl = fetch) {
  const url = new URL(AIR_QUALITY_URL);
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("current", "us_aqi,pm2_5,pm10");
  url.searchParams.set("hourly", "us_aqi,pm2_5,wind_speed_10m,relative_humidity_2m,temperature_2m");
  url.searchParams.set("forecast_days", "1");

  return fetchOpenMeteoJson(
    url.toString(),
    "Unable to fetch live air quality data right now.",
    fetchImpl,
  );
}
