export const AQI_BANDS = [
  {
    max: 50,
    category: "Good",
    color: "#0d9488",
    symbol: "●",
    theme: { a: "#0f3d44", b: "#115e59", c: "#071f26", accent: "#2dd4bf", haze: 0.14, blobSec: 22, breathSec: 6.4, scale: 1.045, particle: 0.12 },
  },
  {
    max: 100,
    category: "Moderate",
    color: "#ca8a04",
    symbol: "◐",
    theme: { a: "#423a12", b: "#6b5413", c: "#1f1b0a", accent: "#facc15", haze: 0.28, blobSec: 18, breathSec: 5.4, scale: 1.04, particle: 0.25 },
  },
  {
    max: 150,
    category: "Unhealthy for Sensitive Groups",
    color: "#ea580c",
    symbol: "▲",
    theme: { a: "#5a2b0c", b: "#7c3710", c: "#241108", accent: "#fb923c", haze: 0.42, blobSec: 15, breathSec: 4.3, scale: 1.032, particle: 0.42 },
  },
  {
    max: 200,
    category: "Unhealthy",
    color: "#dc2626",
    symbol: "◆",
    theme: { a: "#5c1717", b: "#7f1d1d", c: "#260a0d", accent: "#f87171", haze: 0.56, blobSec: 12, breathSec: 3.4, scale: 1.026, particle: 0.6 },
  },
  {
    max: 300,
    category: "Very Unhealthy",
    color: "#9333ea",
    symbol: "⬢",
    theme: { a: "#451952", b: "#581c87", c: "#1d0b2b", accent: "#c084fc", haze: 0.68, blobSec: 10, breathSec: 2.8, scale: 1.02, particle: 0.78 },
  },
  {
    max: Infinity,
    category: "Hazardous",
    color: "#881337",
    symbol: "✖",
    theme: { a: "#4c0d1f", b: "#6d142c", c: "#1c060d", accent: "#fb7185", haze: 0.8, blobSec: 8, breathSec: 2.3, scale: 1.015, particle: 0.92 },
  },
];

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
 * Find the matching AQI band metadata for a numeric US AQI value.
 * @param {number} aqi
 */
export function selectAqiBand(aqi) {
  const normalized = Math.max(0, Math.round(Number(aqi) || 0));
  return AQI_BANDS.find((band) => normalized <= band.max);
}
