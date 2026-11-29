import { createTtlCache } from "./cache.mjs";
import {
  AIR_QUALITY_URL,
  AQI_CACHE_TTL_MS,
  CITY_SEARCH_CACHE_TTL_MS,
  GEOCODING_URL,
  HTTP_TIMEOUT_MS,
  MAX_CACHE_ENTRIES,
} from "./config.mjs";
import { selectAqiBand } from "./constants.mjs";

const aqiCache = createTtlCache({
  ttlMs: AQI_CACHE_TTL_MS,
  maxEntries: MAX_CACHE_ENTRIES,
});

const citySearchCache = createTtlCache({
  ttlMs: CITY_SEARCH_CACHE_TTL_MS,
  maxEntries: MAX_CACHE_ENTRIES,
});

export class CityNotFoundError extends Error {}
export class AirQualityServiceError extends Error {}

/**
 * Map a numeric US AQI value to its health category, color, and symbol.
 * @param {number} aqi
 */
export function categorizeAqi(aqi) {
  const band = selectAqiBand(aqi);
  return { category: band.category, color: band.color, symbol: band.symbol };
}

export function clearAqiCache() {
  aqiCache.clear();
  citySearchCache.clear();
}

/**
 * Shared Open-Meteo JSON fetch helper with timeout and error normalization.
 * @param {string} url
 * @param {string} errorMessage
 * @param {typeof fetch} [fetchImpl]
 */
export async function fetchOpenMeteoJson(url, errorMessage, fetchImpl = fetch) {
  try {
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new AirQualityServiceError(`Upstream request failed (${response.status}).`);
    }
    return await response.json();
  } catch (err) {
    if (err instanceof AirQualityServiceError) throw err;
    throw new AirQualityServiceError(errorMessage);
  }
}

function formatHourRange(startIso, endIso) {
  const start = String(startIso || "").slice(11, 16) || "00:00";
  const endHour = Number(String(endIso || "").slice(11, 13));
  const end = Number.isFinite(endHour)
    ? `${String((endHour + 1) % 24).padStart(2, "0")}:00`
    : "02:00";
  return `${start}–${end}`;
}

/**
 * Compute best 2-hour ventilation/outdoor window, peak smog window, and stagnant-air flag.
 * @param {object} hourly
 */
export function computeSmogWindows(hourly) {
  const times = Array.isArray(hourly?.time) ? hourly.time : [];
  const aqis = Array.isArray(hourly?.us_aqi) ? hourly.us_aqi : [];
  const winds = Array.isArray(hourly?.wind_speed_10m) ? hourly.wind_speed_10m : [];
  const humidities = Array.isArray(hourly?.relative_humidity_2m) ? hourly.relative_humidity_2m : [];
  const temps = Array.isArray(hourly?.temperature_2m) ? hourly.temperature_2m : [];

  if (times.length < 2 || aqis.length < 2) {
    return {
      best_window: "Mid-afternoon (13:00–15:00)",
      avoid_window: "Early morning & late evening",
      stagnant_air: false,
    };
  }

  let bestIdx = 0;
  let bestSum = Infinity;
  let worstIdx = 0;
  let worstSum = -Infinity;

  for (let i = 0; i < Math.min(times.length, aqis.length) - 1; i += 1) {
    const a = Number(aqis[i]);
    const b = Number(aqis[i + 1]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    const sum = a + b;
    if (sum < bestSum) {
      bestSum = sum;
      bestIdx = i;
    }
    if (sum > worstSum) {
      worstSum = sum;
      worstIdx = i;
    }
  }

  const validWinds = winds.map(Number).filter(Number.isFinite);
  const avgWind = validWinds.length
    ? validWinds.reduce((acc, v) => acc + v, 0) / validWinds.length
    : 10;
  const finiteHumidities = humidities.map(Number).filter(Number.isFinite);
  const maxHumidity = finiteHumidities.length ? Math.max(...finiteHumidities) : 50;
  const finiteTemps = temps.map(Number).filter(Number.isFinite);
  const minTemp = finiteTemps.length ? Math.min(...finiteTemps) : 20;
  const stagnantAir = avgWind < 6 && (maxHumidity >= 75 || minTemp <= 12);

  return {
    best_window: formatHourRange(times[bestIdx], times[bestIdx + 1]),
    avoid_window: formatHourRange(times[worstIdx], times[worstIdx + 1]),
    stagnant_air: stagnantAir,
  };
}

/**
 * Search cities starting with query and format each as "City, State" (cached 1h).
 * @param {string} query
 * @param {typeof fetch} [fetchImpl]
 */
export async function searchCities(query, fetchImpl = fetch) {
  const cleaned = String(query || "").trim();
  if (cleaned.length < 2) return [];

  const cacheKey = `search:${cleaned.toLowerCase()}`;
  const cached = citySearchCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL(GEOCODING_URL);
  url.searchParams.set("name", cleaned);
  url.searchParams.set("count", "10");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const payload = await fetchOpenMeteoJson(
    url.toString(),
    "Unable to reach the location lookup service.",
    fetchImpl,
  );

  const results = Array.isArray(payload?.results) ? payload.results : [];
  const prefix = cleaned.toLowerCase();
  const seen = new Set();
  const suggestions = [];

  for (const match of results) {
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
      latitude: Number(Number(match.latitude).toFixed(2)),
      longitude: Number(Number(match.longitude).toFixed(2)),
      label,
    });
  }

  citySearchCache.set(cacheKey, suggestions);
  return suggestions;
}

async function geocodeCity(city, fetchImpl = fetch, targetCoords = null) {
  const cacheKey = targetCoords
    ? `geo:${city.toLowerCase()}:${targetCoords.latitude.toFixed(1)}:${targetCoords.longitude.toFixed(1)}`
    : `geo:${city.toLowerCase()}`;
  const cached = citySearchCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL(GEOCODING_URL);
  url.searchParams.set("name", city);
  url.searchParams.set("count", targetCoords ? "5" : "1");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const payload = await fetchOpenMeteoJson(
    url.toString(),
    "Unable to reach the location lookup service.",
    fetchImpl,
  );

  const results = payload?.results;
  if (!Array.isArray(results) || results.length === 0) {
    throw new CityNotFoundError(`Could not find a city matching '${city}'.`);
  }

  let match = results[0];
  if (targetCoords && results.length > 1) {
    let bestDist = Infinity;
    for (const candidate of results) {
      const dist =
        Math.abs(Number(candidate.latitude) - targetCoords.latitude) +
        Math.abs(Number(candidate.longitude) - targetCoords.longitude);
      if (dist < bestDist) {
        bestDist = dist;
        match = candidate;
      }
    }
  }

  const resolved = {
    locationName: String(match.name || city),
    country: match.country ? String(match.country) : null,
    latitude: Number(Number(match.latitude).toFixed(2)),
    longitude: Number(Number(match.longitude).toFixed(2)),
  };
  citySearchCache.set(cacheKey, resolved);
  return resolved;
}

/**
 * Fetch live AQI, PM2.5, PM10, and hourly smog windows with 10-min unified coord caching.
 * @param {{ city?: string, latitude?: number, longitude?: number }} location
 * @param {typeof fetch} [fetchImpl]
 */
export async function fetchAirQuality({ city, latitude, longitude }, fetchImpl = fetch) {
  const hasCoords = typeof latitude === "number" && typeof longitude === "number";
  if (hasCoords) {
    const roundedLat = Number(latitude.toFixed(2));
    const roundedLon = Number(longitude.toFixed(2));
    const earlyCached = aqiCache.get(`coords:${roundedLat.toFixed(2)}:${roundedLon.toFixed(2)}`);
    if (earlyCached) return earlyCached;
  }

  let locationName;
  let country = null;
  let lat;
  let lon;

  if (city && hasCoords) {
    // Verify client-supplied city against geocoding; fall back to rounded coords if mismatched.
    try {
      const geo = await geocodeCity(city, fetchImpl, { latitude, longitude });
      const latMatch = Math.abs(geo.latitude - latitude) <= 0.1;
      const lonMatch = Math.abs(geo.longitude - longitude) <= 0.1;
      if (latMatch && lonMatch) {
        locationName = geo.locationName;
        country = geo.country;
        lat = geo.latitude;
        lon = geo.longitude;
      } else {
        lat = Number(latitude.toFixed(2));
        lon = Number(longitude.toFixed(2));
        locationName = `Your Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
      }
    } catch {
      lat = Number(latitude.toFixed(2));
      lon = Number(longitude.toFixed(2));
      locationName = `Your Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
    }
  } else if (hasCoords) {
    lat = Number(latitude.toFixed(2));
    lon = Number(longitude.toFixed(2));
    locationName = `Your Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
  } else if (city) {
    const geo = await geocodeCity(city, fetchImpl);
    locationName = geo.locationName;
    country = geo.country;
    lat = geo.latitude;
    lon = geo.longitude;
  } else {
    throw new Error("Either city or latitude/longitude must be provided.");
  }

  const cacheKey = `coords:${lat.toFixed(2)}:${lon.toFixed(2)}`;
  const cached = aqiCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL(AIR_QUALITY_URL);
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("current", "us_aqi,pm2_5,pm10");
  url.searchParams.set(
    "hourly",
    "us_aqi,pm2_5,wind_speed_10m,relative_humidity_2m,temperature_2m",
  );
  url.searchParams.set("forecast_days", "1");

  const payload = await fetchOpenMeteoJson(
    url.toString(),
    "Unable to fetch live air quality data right now.",
    fetchImpl,
  );

  const current = payload?.current || {};
  if (current.us_aqi == null || current.pm2_5 == null || current.pm10 == null) {
    throw new AirQualityServiceError("Air quality data is currently unavailable for this location.");
  }

  const aqi = Math.max(0, Math.round(Number(current.us_aqi)));
  const { category, color, symbol } = categorizeAqi(aqi);
  const windows = computeSmogWindows(payload?.hourly);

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
    ...windows,
  };

  aqiCache.set(cacheKey, result);
  return result;
}
