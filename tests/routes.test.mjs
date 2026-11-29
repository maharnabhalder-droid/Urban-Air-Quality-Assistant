import assert from "node:assert/strict";
import test from "node:test";
import { POST as advicePost } from "../app/api/advice/route.js";
import { GET as citiesGet } from "../app/api/cities/route.js";
import { POST as followupPost } from "../app/api/followup/route.js";
import { GET as healthGet } from "../app/api/health/route.js";
import { NotFoundError, UpstreamError, toHttpResponse } from "../lib/errors/appErrors.mjs";
import { AdviceRequestSchema } from "../lib/schemas/adviceSchemas.mjs";
import { handleAdviceRequest, handleFollowUpRequest } from "../lib/services/adviceOrchestrator.mjs";
import { clearAdviceCache, generateAdvice } from "../lib/services/advisorService.mjs";
import { clearAqiCache, fetchAirQuality } from "../lib/services/airService.mjs";
import { clearRateLimits } from "../lib/utils/rateLimit.mjs";
import { readJsonBody } from "../lib/utils/requestUtils.mjs";
import { middleware } from "../middleware.js";

const SAMPLE_PROFILE = {
  household: "kids",
  commute_mode: "public_transit",
  home_type: "no_ac_purifier",
  budget: "low",
  language: "en",
};

test("GET /api/health returns ok and middleware attaches CSP nonce + security headers", async () => {
  const healthRes = await healthGet();
  assert.equal(healthRes.status, 200);
  assert.deepEqual(await healthRes.json(), { status: "ok" });

  const response = middleware(new Request("http://localhost/"));
  const csp = response.headers.get("content-security-policy") || "";
  assert.match(csp, /'nonce-[A-Za-z0-9+/=]+'/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("permissions-policy"), "geolocation=(self)");
});

test("POST /api/advice validates malformed JSON, oversized body, and invalid profile", async () => {
  clearRateLimits();
  const badJsonRes = await advicePost(
    new Request("http://localhost/api/advice", { method: "POST", body: "{bad-json" }),
  );
  assert.equal(badJsonRes.status, 400);

  const hugeRes = await advicePost(
    new Request("http://localhost/api/advice", {
      method: "POST",
      body: JSON.stringify({ city: "Mumbai", pad: "x".repeat(5000), profile: SAMPLE_PROFILE }),
    }),
  );
  assert.equal(hugeRes.status, 413);

  const invalidRes = await advicePost(
    new Request("http://localhost/api/advice", {
      method: "POST",
      body: JSON.stringify({ city: "Mumbai", profile: { ...SAMPLE_PROFILE, budget: "invalid" } }),
    }),
  );
  assert.equal(invalidRes.status, 422);
});

test("GET /api/cities validates query length and enforces rate limiting", async () => {
  clearRateLimits();
  const shortRes = await citiesGet(new Request("http://localhost/api/cities?q=a"));
  assert.equal(shortRes.status, 422);

  const longRes = await citiesGet(new Request(`http://localhost/api/cities?q=${"a".repeat(81)}`));
  assert.equal(longRes.status, 422);

  for (let i = 0; i < 30; i += 1) {
    await citiesGet(
      new Request("http://localhost/api/cities?q=a", { headers: { "x-real-ip": "198.51.100.77" } }),
    );
  }
  const limitedRes = await citiesGet(
    new Request("http://localhost/api/cities?q=a", { headers: { "x-real-ip": "198.51.100.77" } }),
  );
  assert.equal(limitedRes.status, 429);
});

test("POST /api/followup validates malformed JSON, oversized body, and invalid payload", async () => {
  clearRateLimits();
  const badJson = await followupPost(
    new Request("http://localhost/api/followup", { method: "POST", body: "{bad" }),
  );
  assert.equal(badJson.status, 400);

  const oversized = await followupPost(
    new Request("http://localhost/api/followup", {
      method: "POST",
      body: JSON.stringify({ city: "Mumbai", question: "x".repeat(5000), profile: SAMPLE_PROFILE }),
    }),
  );
  assert.equal(oversized.status, 413);

  const invalid = await followupPost(
    new Request("http://localhost/api/followup", {
      method: "POST",
      body: JSON.stringify({ city: "Mumbai", question: "x", profile: SAMPLE_PROFILE }),
    }),
  );
  assert.equal(invalid.status, 422);
});

test("handleFollowUpRequest covers degraded AI, 404, 502, and 429 rate-limit branches", async () => {
  clearRateLimits();
  const sampleAir = {
    location_name: "Mumbai",
    aqi: 160,
    category: "Unhealthy",
    best_window: "13:00–15:00",
    avoid_window: "07:00–09:00",
  };

  const degraded = await handleFollowUpRequest(
    { city: "Mumbai", profile: SAMPLE_PROFILE, question: "Safe hours?" },
    "198.51.100.11",
    {
      fetchAirQuality: async () => sampleAir,
      answerFollowUp: async () => {
        throw new UpstreamError("503");
      },
    },
  );
  assert.equal(degraded.status, 200);
  assert.equal(degraded.body.degraded, true);
  assert.match(degraded.body.answer, /13:00–15:00/);

  const notFound = await handleFollowUpRequest(
    { city: "Nowhere", profile: SAMPLE_PROFILE, question: "Safe hours?" },
    "198.51.100.12",
    {
      fetchAirQuality: async () => {
        throw new NotFoundError("Not found");
      },
      answerFollowUp: async () => "",
    },
  );
  assert.equal(notFound.status, 404);

  const upstreamErr = await handleFollowUpRequest(
    { city: "Mumbai", profile: SAMPLE_PROFILE, question: "Safe hours?" },
    "198.51.100.13",
    {
      fetchAirQuality: async () => {
        throw new UpstreamError("Upstream down");
      },
      answerFollowUp: async () => "",
    },
  );
  assert.equal(upstreamErr.status, 502);

  for (let i = 0; i < 10; i += 1) {
    await handleFollowUpRequest(
      { city: "Mumbai", profile: SAMPLE_PROFILE, question: "Safe hours?" },
      "198.51.100.14",
      { fetchAirQuality: async () => sampleAir, answerFollowUp: async () => "Ok" },
    );
  }
  const limited = await handleFollowUpRequest(
    { city: "Mumbai", profile: SAMPLE_PROFILE, question: "Safe hours?" },
    "198.51.100.14",
    { fetchAirQuality: async () => sampleAir, answerFollowUp: async () => "Ok" },
  );
  assert.equal(limited.status, 429);
});

test("E2E integration: handleAdviceRequest runs real fetchAirQuality + generateAdvice with mocked transport", async () => {
  clearRateLimits();
  clearAqiCache();
  clearAdviceCache();

  const fakeFetch = async (url) => {
    if (url.includes("geocoding-api")) {
      return {
        ok: true,
        json: async () => ({
          results: [{ name: "Delhi", country: "India", latitude: 28.61, longitude: 77.21 }],
        }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        current: { us_aqi: 260, pm2_5: 150.5, pm10: 210.0 },
        hourly: {
          time: ["2026-11-29T07:00", "2026-11-29T08:00", "2026-11-29T13:00", "2026-11-29T14:00"],
          us_aqi: [290, 280, 180, 175],
        },
      }),
    };
  };

  const mockItem = {
    title: "Seal room",
    action: "Close windows during peak smog.",
    impact: "Lowers indoor fine particle entry.",
    category_tag: "seal_drafts",
  };
  const mockGeminiClient = () => ({
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          daily_routines: [mockItem],
          indoor_hacks: [mockItem],
          sustainable_alternatives: [mockItem],
        }),
      }),
    },
  });

  const res = await handleAdviceRequest(
    { city: "Delhi", profile: SAMPLE_PROFILE },
    "203.0.113.88",
    {
      fetchAirQuality: (loc) => fetchAirQuality(loc, fakeFetch),
      generateAdvice: (aq, prof) => generateAdvice(aq, prof, { getClient: mockGeminiClient }),
    },
  );

  assert.equal(res.status, 200);
  assert.equal(res.body.degraded, false);
  assert.equal(res.body.air_quality.location_name, "Delhi");
  assert.equal(res.body.air_quality.best_window, "13:00–15:00");
  assert.equal(res.body.advice.daily_routines[0].health_level, "Medium");
});

test("toHttpResponse maps unknown errors to 500, readJsonBody checks content-length/stream errors, and schemas/cities reject bad inputs", async () => {
  const err500 = toHttpResponse(new Error("boom"));
  assert.equal(err500.status, 500);
  assert.equal(err500.body.detail, "An unexpected error occurred.");

  const contentLenReq = new Request("http://localhost/api/advice", {
    method: "POST",
    headers: { "content-length": "9000" },
    body: "{}",
  });
  await assert.rejects(() => readJsonBody(contentLenReq), { status: 413 });

  const brokenTextReq = {
    headers: new Headers(),
    text: async () => {
      throw new Error("stream fail");
    },
  };
  await assert.rejects(() => readJsonBody(/** @type {any} */ (brokenTextReq)), { status: 400 });

  assert.equal(
    AdviceRequestSchema.safeParse({ latitude: 19.08, profile: SAMPLE_PROFILE }).success,
    false,
  );
  assert.equal(AdviceRequestSchema.safeParse({ profile: SAMPLE_PROFILE }).success, false);

  clearRateLimits();
  const badCharsRes = await citiesGet(new Request("http://localhost/api/cities?q=Mum<script>"));
  assert.equal(badCharsRes.status, 422);
});

test("GET /api/health enforces 120/min per-IP rate limit", async () => {
  clearRateLimits();
  for (let i = 0; i < 120; i += 1) {
    const res = await healthGet(
      new Request("http://localhost/api/health", { headers: { "x-real-ip": "198.51.100.200" } }),
    );
    assert.equal(res.status, 200);
  }
  const limited = await healthGet(
    new Request("http://localhost/api/health", { headers: { "x-real-ip": "198.51.100.200" } }),
  );
  assert.equal(limited.status, 429);
});
