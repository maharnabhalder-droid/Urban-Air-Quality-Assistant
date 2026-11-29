import assert from "node:assert/strict";
import test from "node:test";
import { NotFoundError, UpstreamError } from "../lib/errors/appErrors.mjs";
import { fetchOpenMeteoJson, searchCities } from "../lib/services/airClient.mjs";
import { clearAqiCache, fetchAirQuality } from "../lib/services/airService.mjs";
import { categorizeAqi, computeSmogWindows } from "../lib/services/smogWindows.mjs";

test("categorizeAqi maps US AQI boundary values including 500", () => {
  const cases = [
    [-5, "Good"],
    [0, "Good"],
    [50, "Good"],
    [51, "Moderate"],
    [100, "Moderate"],
    [101, "Unhealthy for Sensitive Groups"],
    [150, "Unhealthy for Sensitive Groups"],
    [151, "Unhealthy"],
    [200, "Unhealthy"],
    [201, "Very Unhealthy"],
    [300, "Very Unhealthy"],
    [301, "Hazardous"],
    [500, "Hazardous"],
  ];

  for (const [aqi, expected] of cases) {
    const result = categorizeAqi(aqi);
    assert.equal(result.category, expected);
    assert.match(result.color, /^#[0-9a-f]{6}$/i);
    assert.ok(result.symbol.length >= 1);
  }
});

test("computeSmogWindows handles normal, all-equal, and missing hourly data", () => {
  const normal = computeSmogWindows({
    time: ["2026-11-29T07:00", "2026-11-29T08:00", "2026-11-29T13:00", "2026-11-29T14:00"],
    us_aqi: [240, 220, 90, 95],
    wind_speed_10m: [2.5, 3.0, 4.0, 3.5],
    relative_humidity_2m: [82, 80, 65, 68],
    temperature_2m: [10, 11, 18, 17],
  });
  assert.equal(normal.best_window, "13:00–15:00");
  assert.equal(normal.avoid_window, "07:00–09:00");
  assert.equal(normal.stagnant_air, true);

  const flat = computeSmogWindows({
    time: ["2026-11-29T07:00", "2026-11-29T08:00", "2026-11-29T09:00"],
    us_aqi: [100, 100, 100],
  });
  assert.equal(flat.best_window, "07:00–09:00");
  assert.equal(flat.stagnant_air, false);

  const missing = computeSmogWindows({});
  assert.equal(missing.best_window, "Mid-afternoon (13:00–15:00)");
  assert.equal(missing.stagnant_air, false);
});

test("fetchAirQuality throws NotFoundError for unknown city and UpstreamError for missing metrics", async () => {
  clearAqiCache();
  const emptyGeo = async () => ({ ok: true, json: async () => ({ results: [] }) });
  await assert.rejects(() => fetchAirQuality({ city: "AtlantisNowhere" }, emptyGeo), NotFoundError);

  clearAqiCache();
  const missingCurrent = async () => ({ ok: true, json: async () => ({ current: {} }) });
  await assert.rejects(
    () => fetchAirQuality({ latitude: 19.08, longitude: 72.88 }, missingCurrent),
    UpstreamError,
  );
});

test("fetchAirQuality disambiguates homonyms, rejects mismatched city labels, and shares cache", async () => {
  clearAqiCache();
  let airCalls = 0;
  const fakeFetch = async (url) => {
    if (url.includes("geocoding-api")) {
      return {
        ok: true,
        json: async () => ({
          results: [
            { name: "London", country: "United Kingdom", latitude: 51.51, longitude: -0.13 },
            { name: "London", country: "Canada", latitude: 42.98, longitude: -81.25 },
          ],
        }),
      };
    }
    airCalls += 1;
    return {
      ok: true,
      json: async () => ({
        current: { us_aqi: 45, pm2_5: 10.2, pm10: 18.4 },
        hourly: { time: ["2026-11-29T13:00", "2026-11-29T14:00"], us_aqi: [40, 42] },
      }),
    };
  };

  const caLondon = await fetchAirQuality(
    { city: "London", latitude: 42.98, longitude: -81.25 },
    fakeFetch,
  );
  assert.equal(caLondon.location_name, "London");
  assert.equal(caLondon.country, "Canada");
  assert.equal(airCalls, 1);

  const cachedHit = await fetchAirQuality({ latitude: 42.981, longitude: -81.249 }, fakeFetch);
  assert.equal(airCalls, 1);
  assert.equal(cachedHit.aqi, 45);

  clearAqiCache();
  const mismatched = await fetchAirQuality(
    { city: "London", latitude: 10.0, longitude: 10.0 },
    fakeFetch,
  );
  assert.equal(mismatched.location_name, "Your Location (10.00, 10.00)");
});

test("searchCities formats prefix-matched results as 'City, State'", async () => {
  clearAqiCache();
  const fakeFetch = async () => ({
    ok: true,
    json: async () => ({
      results: [
        {
          name: "Mumbai",
          admin1: "Maharashtra",
          country: "India",
          latitude: 19.07,
          longitude: 72.87,
        },
        {
          name: "Mumbra",
          admin1: "Maharashtra",
          country: "India",
          latitude: 19.17,
          longitude: 73.02,
        },
        { name: "New Delhi", admin1: "Delhi", country: "India", latitude: 28.61, longitude: 77.2 },
      ],
    }),
  });

  const results = await searchCities("Mum", fakeFetch);
  assert.equal(results.length, 2);
  assert.equal(results[0].label, "Mumbai, Maharashtra");
  assert.equal(results[1].label, "Mumbra, Maharashtra");
});

test("fetchOpenMeteoJson throws UpstreamError on HTTP non-ok and fetch rejection", async () => {
  await assert.rejects(
    () =>
      fetchOpenMeteoJson("https://example.test", "Down", async () => ({ ok: false, status: 503 })),
    UpstreamError,
  );
  await assert.rejects(
    () =>
      fetchOpenMeteoJson("https://example.test", "Network down", async () => {
        throw new Error("ECONNRESET");
      }),
    UpstreamError,
  );
});
