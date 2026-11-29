/** Custom hook managing Zod-validated localStorage persistence for the latest smog plan. */

import { useEffect, useState } from "react";
import { AdviceSectionsSchema } from "../../lib/schemas/adviceSchemas.mjs";

const LAST_PLAN_KEY = "urban-air-last-plan-v1";

/**
 * @returns {{ savedPlan: object | null, persistPlan: (result: object, locationPayload: object, profile: object) => void }}
 */
export function useSavedPlan() {
  const [savedPlan, setSavedPlan] = useState(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LAST_PLAN_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const aq = parsed?.result?.air_quality;
      const validAir =
        aq &&
        typeof aq.location_name === "string" &&
        Number.isFinite(aq.aqi) &&
        Number.isFinite(aq.pm2_5) &&
        Number.isFinite(aq.pm10);
      const validAdvice = AdviceSectionsSchema.safeParse(parsed?.result?.advice);
      if (validAir && validAdvice.success) {
        setSavedPlan(parsed);
      }
    } catch {
      // Ignore corrupted or restricted storage.
    }
  }, []);

  const persistPlan = (result, locationPayload, profile) => {
    try {
      const snapshot = {
        result,
        locationPayload,
        profile: { ...profile },
        savedAt: new Date().toLocaleTimeString(),
      };
      window.localStorage.setItem(LAST_PLAN_KEY, JSON.stringify(snapshot));
      setSavedPlan(snapshot);
    } catch {
      // Ignore storage quota errors.
    }
  };

  return { savedPlan, persistPlan };
}
