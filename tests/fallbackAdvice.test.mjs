import assert from "node:assert/strict";
import test from "node:test";
import { AQI_BANDS } from "../lib/config/constants.mjs";
import { AdviceSectionsSchema } from "../lib/schemas/adviceSchemas.mjs";
import { getFallbackAdvice } from "../lib/services/fallbackService.mjs";

const PROFILE = {
  household: "kids",
  commute_mode: "public_transit",
  home_type: "no_ac_purifier",
  budget: "low",
};

test("getFallbackAdvice returns schema-valid advice for every AQI band", () => {
  for (const band of AQI_BANDS) {
    const aqi = band.max === Infinity ? 350 : band.max;
    const airQuality = {
      location_name: "Delhi",
      aqi,
      category: band.category,
      best_window: "13:00–15:00",
      avoid_window: "07:00–09:00",
      stagnant_air: aqi > 150,
    };

    const advice = getFallbackAdvice(airQuality, PROFILE);
    const parsed = AdviceSectionsSchema.safeParse(advice);
    assert.equal(parsed.success, true, `Failed schema for band ${band.category}`);
  }
});

test("getFallbackAdvice tailors work_from_home routines without roadside commute steps", () => {
  const wfhAdvice = getFallbackAdvice(
    {
      location_name: "Delhi",
      aqi: 180,
      category: "Unhealthy",
      best_window: "13:00–15:00",
      avoid_window: "07:00–09:00",
    },
    { ...PROFILE, commute_mode: "work_from_home" },
  );
  assert.match(wfhAdvice.daily_routines[1].title, /remote workdays/i);
  assert.equal(AdviceSectionsSchema.safeParse(wfhAdvice).success, true);
});
