/** Helper to apply AQI-reactive CSS custom properties to documentElement. */

import { selectAqiBand } from "../../lib/config/constants.mjs";

/**
 * Update CSS theme tokens on documentElement for the given AQI and PM2.5 levels.
 * @param {number} aqi
 * @param {number} pm25
 * @returns {void}
 */
export function applyAtmosphere(aqi, pm25) {
  const { theme } = selectAqiBand(aqi);
  const rootStyle = document.documentElement.style;
  const particleBoost = Math.min(0.95, Math.max(theme.particle, pm25 / 200));

  rootStyle.setProperty("--atmo-a", theme.a);
  rootStyle.setProperty("--atmo-b", theme.b);
  rootStyle.setProperty("--atmo-c", theme.c);
  rootStyle.setProperty("--aqi-accent", theme.accent);
  rootStyle.setProperty("--haze-opacity", String(theme.haze));
  rootStyle.setProperty("--blob-duration", `${theme.blobSec}s`);
  rootStyle.setProperty("--breath-duration", `${theme.breathSec}s`);
  rootStyle.setProperty("--breath-scale", String(theme.scale));
  rootStyle.setProperty("--particle-opacity", particleBoost.toFixed(2));
}
