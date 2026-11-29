/** Pure functions for AQI categorization and hourly smog window calculation. */

import {
  DEFAULT_HUMIDITY_PCT,
  DEFAULT_TEMP_C,
  DEFAULT_WIND_KMH,
  STAGNANT_HUMIDITY_PCT,
  STAGNANT_TEMP_C,
  STAGNANT_WIND_KMH,
  selectAqiBand,
} from "../config/constants.mjs";

/**
 * Map a numeric US AQI value to its health category, color, and symbol.
 * @param {number} aqi
 * @returns {{ category: string, color: string, symbol: string }}
 */
export function categorizeAqi(aqi) {
  const band = selectAqiBand(aqi);
  return { category: band.category, color: band.color, symbol: band.symbol };
}

/**
 * Format an adjacent two-hour ISO timestamp pair as "HH:MM–HH:MM".
 * @param {string} startIso
 * @param {string} endIso
 * @returns {string}
 */
function formatHourRange(startIso, endIso) {
  const start = String(startIso || "").slice(11, 16) || "00:00";
  const endHour = Number(String(endIso || "").slice(11, 13));
  const end = Number.isFinite(endHour)
    ? `${String((endHour + 1) % 24).padStart(2, "0")}:00`
    : "02:00";
  return `${start}–${end}`;
}

/**
 * Find the contiguous 2-hour indices with lowest and highest summed AQI.
 * @param {string[]} times
 * @param {number[]} aqis
 * @returns {{ bestIdx: number, worstIdx: number } | null}
 */
function findExtremeWindowIndices(times, aqis) {
  let bestIdx = -1;
  let bestSum = Infinity;
  let worstIdx = -1;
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
  return bestIdx >= 0 ? { bestIdx, worstIdx } : null;
}

/**
 * Compute best 2-hour ventilation/outdoor window, peak smog window, and stagnant-air flag.
 * @param {{ time?: string[], us_aqi?: number[], wind_speed_10m?: number[], relative_humidity_2m?: number[], temperature_2m?: number[] }} [hourly]
 * @returns {{ best_window: string, avoid_window: string, stagnant_air: boolean }}
 */
export function computeSmogWindows(hourly = {}) {
  const times = Array.isArray(hourly?.time) ? hourly.time : [];
  const aqis = Array.isArray(hourly?.us_aqi) ? hourly.us_aqi : [];
  const indices =
    times.length >= 2 && aqis.length >= 2 ? findExtremeWindowIndices(times, aqis) : null;

  if (!indices) {
    return {
      best_window: "Mid-afternoon (13:00–15:00)",
      avoid_window: "Early morning & late evening",
      stagnant_air: false,
    };
  }

  const winds = (Array.isArray(hourly?.wind_speed_10m) ? hourly.wind_speed_10m : [])
    .map(Number)
    .filter(Number.isFinite);
  const humidities = (
    Array.isArray(hourly?.relative_humidity_2m) ? hourly.relative_humidity_2m : []
  )
    .map(Number)
    .filter(Number.isFinite);
  const temps = (Array.isArray(hourly?.temperature_2m) ? hourly.temperature_2m : [])
    .map(Number)
    .filter(Number.isFinite);

  const avgWind = winds.length ? winds.reduce((a, b) => a + b, 0) / winds.length : DEFAULT_WIND_KMH;
  const maxHumidity = humidities.length ? Math.max(...humidities) : DEFAULT_HUMIDITY_PCT;
  const minTemp = temps.length ? Math.min(...temps) : DEFAULT_TEMP_C;

  return {
    best_window: formatHourRange(times[indices.bestIdx], times[indices.bestIdx + 1]),
    avoid_window: formatHourRange(times[indices.worstIdx], times[indices.worstIdx + 1]),
    stagnant_air:
      avgWind < STAGNANT_WIND_KMH &&
      (maxHumidity >= STAGNANT_HUMIDITY_PCT || minTemp <= STAGNANT_TEMP_C),
  };
}
