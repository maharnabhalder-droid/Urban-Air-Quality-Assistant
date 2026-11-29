/** Reference impact factors and personal PM2.5 exposure simulation helpers. */

import { MAX_COMBINED_PM25_REDUCTION } from "../config/constants.mjs";

export const IMPACT_FACTORS = [
  {
    id: "hepa_purifier",
    label: "Run HEPA purifier or DIY box-fan filter",
    healthLevel: "High",
    emissionsLevel: "Low",
    pm25ReductionPct: 45,
    co2SavedGramsPerKm: 0,
    reason: "Approximate estimate: ~35–55% lower indoor PM2.5 in a closed room.",
    keywords: ["purifier", "hepa", "filter", "diy", "box fan", "merv"],
  },
  {
    id: "seal_drafts",
    label: "Seal window & door drafts during smog peaks",
    healthLevel: "Medium",
    emissionsLevel: "Low",
    pm25ReductionPct: 20,
    co2SavedGramsPerKm: 0,
    reason: "Approximate estimate: ~15–25% less outdoor PM2.5 infiltration.",
    keywords: ["seal", "gap", "draft", "window", "door", "towel", "curtain"],
  },
  {
    id: "shift_window",
    label: "Shift outdoor activity to cleanest 2-hour window",
    healthLevel: "High",
    emissionsLevel: "Low",
    pm25ReductionPct: 25,
    co2SavedGramsPerKm: 0,
    reason: "Approximate estimate: ~20–30% lower peak inhalation during inversions.",
    keywords: ["window", "morning", "evening", "afternoon", "timing", "indoor", "mask"],
  },
  {
    id: "transit_swap",
    label: "Swap 2-wheeler/car trip for metro, bus, or carpool",
    healthLevel: "Medium",
    emissionsLevel: "High",
    pm25ReductionPct: 10,
    co2SavedGramsPerKm: 110,
    reason: "Approximate estimate: ~80–140 g CO2/km avoided vs. solo motorised trips.",
    keywords: ["metro", "bus", "transit", "carpool", "walk", "cycle", "commute"],
  },
  {
    id: "clean_cooking",
    label: "Use induction/electric cooking + exhaust ventilation",
    healthLevel: "High",
    emissionsLevel: "Medium",
    pm25ReductionPct: 20,
    co2SavedGramsPerKm: 40,
    reason: "Approximate estimate: ~15–25% lower indoor cooking fine-particle spikes.",
    keywords: ["cook", "induction", "lpg", "chimney", "exhaust", "burn", "pledge", "community"],
  },
];

/**
 * Match a suggestion to its closest reference impact factor for grounded badges.
 * Checks category_tag first so non-English responses match deterministically.
 * @param {{ title: string, action: string, impact: string, category_tag?: string }} item
 * @param {string} sectionKey
 * @returns {{ health_level: "Low" | "Medium" | "High", emissions_level: "Low" | "Medium" | "High", impact_summary: string }}
 */
export function matchImpactBadge(item, sectionKey) {
  if (item.category_tag) {
    const tagged = IMPACT_FACTORS.find((f) => f.id === item.category_tag);
    if (tagged) {
      return {
        health_level: /** @type {"Low"|"Medium"|"High"} */ (tagged.healthLevel),
        emissions_level: /** @type {"Low"|"Medium"|"High"} */ (tagged.emissionsLevel),
        impact_summary: tagged.reason,
      };
    }
  }

  const haystack = `${item.title} ${item.action} ${item.impact}`.toLowerCase();
  for (const factor of IMPACT_FACTORS) {
    if (factor.keywords.some((kw) => haystack.includes(kw))) {
      return {
        health_level: /** @type {"Low"|"Medium"|"High"} */ (factor.healthLevel),
        emissions_level: /** @type {"Low"|"Medium"|"High"} */ (factor.emissionsLevel),
        impact_summary: factor.reason,
      };
    }
  }

  if (sectionKey === "sustainable_alternatives") {
    return {
      health_level: "Medium",
      emissions_level: "High",
      impact_summary:
        "Approximate estimate: lowers shared neighborhood combustion and tailpipe emissions.",
    };
  }
  return {
    health_level: "Medium",
    emissions_level: "Low",
    impact_summary: "Approximate estimate: lowers personal fine-particle inhalation during smog.",
  };
}

/**
 * Compute estimated personal PM2.5 exposure delta from toggled simulator actions.
 * @param {number} baselinePm25
 * @param {string[]} selectedIds
 * @returns {{ baselinePm25: number, estimatedPm25: number, pm25Delta: number, reductionPct: number, co2SavedGramsPerKm: number, disclaimer: string }}
 */
export function simulateExposureDelta(baselinePm25, selectedIds) {
  const base = Math.max(0, Number(baselinePm25) || 0);
  const selected = IMPACT_FACTORS.filter((f) => selectedIds.includes(f.id));

  let remainingFraction = 1;
  let co2SavedGramsPerKm = 0;

  for (const factor of selected) {
    remainingFraction *= 1 - factor.pm25ReductionPct / 100;
    co2SavedGramsPerKm += factor.co2SavedGramsPerKm;
  }

  const clampedReduction = Math.min(MAX_COMBINED_PM25_REDUCTION, 1 - remainingFraction);
  const estimatedPm25 = Number((base * (1 - clampedReduction)).toFixed(1));

  return {
    baselinePm25: Number(base.toFixed(1)),
    estimatedPm25,
    pm25Delta: Number((estimatedPm25 - base).toFixed(1)),
    reductionPct: Math.round(clampedReduction * 100),
    co2SavedGramsPerKm,
    disclaimer: "Approximate estimates for planning only.",
  };
}
