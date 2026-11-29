/** Air quality service orchestrating location resolution, caching, and smog window computation. */

import {
  AQI_CACHE_TTL_MS,
  COORD_DECIMALS,
  COORD_MATCH_TOLERANCE_DEG,
  MAX_CACHE_ENTRIES,
} from "../config/constants.mjs";
import { UpstreamError, ValidationError } from "../errors/appErrors.mjs";
import { createTtlCache } from "../utils/cache.mjs";
import { clearCitySearchCache, fetchAirQualityPayload, geocodeCity } from "./airClient.mjs";
import { categorizeAqi, computeSmogWindows } from "./smogWindows.mjs";

const aqiCache = createTtlCache({
  ttlMs: AQI_CACHE_TTL_MS,
  maxEntries: MAX_CACHE_ENTRIES,
});

/** Clear all AQI and city-search caches (for tests). @returns {void} */
export function clearAqiCache() {
  aqiCache.clear();
  clearCitySearchCache();
}

/**
 * Resolve location metadata safely without trusting arbitrary client city strings.
 * @param {{ city?: string, latitude?: number, longitude?: number }} location
 * @param {typeof fetch} fetchImpl
 * @returns {Promise<{ locationName: string, country: string | null, lat: number, lon: number }>}
 * @throws {ValidationError}
 */
async function resolveSafeLocation({ city, latitude, longitude }, fetchImpl) {
  const hasCoords = typeof latitude === "number" && typeof longitude === "number";
  const roundedLat = hasCoords ? Number(latitude.toFixed(COORD_DECIMALS)) : 0;
  const roundedLon = hasCoords ? Number(longitude.toFixed(COORD_DECIMALS)) : 0;

  if (city && hasCoords) {
    try {
      const geo = await geocodeCity(city, fetchImpl, { latitude, longitude });
      const matches =
        Math.abs(geo.latitude - latitude) <= COORD_MATCH_TOLERANCE_DEG &&
        Math.abs(geo.longitude - longitude) <= COORD_MATCH_TOLERANCE_DEG;
      if (matches) {
        return {
          locationName: geo.locationName,
          country: geo.country,
          lat: geo.latitude,
          lon: geo.longitude,
        };
      }
    } catch {
      // Fall back to rounded coordinates if verification lookup fails.
    }
    return {
      locationName: `Your Location (${roundedLat.toFixed(2)}, ${roundedLon.toFixed(2)})`,
      country: null,
      lat: roundedLat,
      lon: roundedLon,
    };
  }

  if (hasCoords) {
    return {
      locationName: `Your Location (${roundedLat.toFixed(2)}, ${roundedLon.toFixed(2)})`,
      country: null,
      lat: roundedLat,
      lon: roundedLon,
    };
  }

  if (city) {
    const geo = await geocodeCity(city, fetchImpl);
    return {
      locationName: geo.locationName,
      country: geo.country,
      lat: geo.latitude,
      lon: geo.longitude,
    };
  }

  throw new ValidationError("Either city or latitude/longitude must be provided.");
}

/**
 * Fetch live AQI, PM2.5, PM10, and hourly smog windows with 10-min unified coord caching.
 * @param {{ city?: string, latitude?: number, longitude?: number }} location
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<object>}
 * @throws {ValidationError | UpstreamError}
 */
export async function fetchAirQuality(location, fetchImpl = fetch) {
  if (typeof location.latitude === "number" && typeof location.longitude === "number") {
    const rLat = Number(location.latitude.toFixed(COORD_DECIMALS)).toFixed(2);
    const rLon = Number(location.longitude.toFixed(COORD_DECIMALS)).toFixed(2);
    const earlyCached = aqiCache.get(`coords:${rLat}:${rLon}`);
    if (earlyCached) return earlyCached;
  }

  const { locationName, country, lat, lon } = await resolveSafeLocation(location, fetchImpl);
  const cacheKey = `coords:${lat.toFixed(2)}:${lon.toFixed(2)}`;
  const cached = aqiCache.get(cacheKey);
  if (cached) return cached;

  const payload = await fetchAirQualityPayload(lat, lon, fetchImpl);
  const current = payload?.current || {};
  if (current.us_aqi == null || current.pm2_5 == null || current.pm10 == null) {
    throw new UpstreamError("Air quality data is currently unavailable for this location.");
  }

  const aqi = Math.max(0, Math.round(Number(current.us_aqi)));
  const { category, color, symbol } = categorizeAqi(aqi);
  const result = {
    location_name: locationName,
    country,
    latitude: lat,
    longitude: lon,
    aqi,
    pm2_5: Math.max(0, Number(Number(current.pm2_5).toFixed(1))),
    pm10: Math.max(0, Number(Number(current.pm10).toFixed(1))),
    category,
    color,
    symbol,
    ...computeSmogWindows(payload?.hourly),
  };

  aqiCache.set(cacheKey, result);
  return result;
}
