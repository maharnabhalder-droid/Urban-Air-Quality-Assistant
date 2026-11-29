import assert from "node:assert/strict";
import test from "node:test";
import { createRateLimiter } from "../lib/utils/rateLimit.mjs";
import { getClientIp } from "../lib/utils/requestUtils.mjs";

test("rate limiter allows 20 requests and blocks the 21st", () => {
  const limiter = createRateLimiter({ maxRequests: 20, windowMs: 60_000, maxBuckets: 10 });
  for (let i = 0; i < 20; i += 1) {
    assert.equal(limiter.isLimited("203.0.113.10"), false);
  }
  assert.equal(limiter.isLimited("203.0.113.10"), true);
});

test("rate limiter resets after window expires and purges expired buckets before evicting", async () => {
  const limiter = createRateLimiter({ maxRequests: 1, windowMs: 30, maxBuckets: 2 });
  assert.equal(limiter.isLimited("198.51.100.1"), false);
  assert.equal(limiter.isLimited("198.51.100.1"), true);

  await new Promise((resolve) => setTimeout(resolve, 45));
  assert.equal(limiter.isLimited("198.51.100.2"), false);
  assert.equal(limiter.isLimited("198.51.100.3"), false);
  assert.equal(limiter.isLimited("198.51.100.1"), false);
});

test("getClientIp handles IPv4, IPv6, empty, malformed, and spoofed leftmost headers", () => {
  const ipv4Req = new Request("http://localhost/api/advice", {
    headers: { "x-forwarded-for": "1.2.3.4, 198.51.100.99" },
  });
  assert.equal(getClientIp(ipv4Req), "198.51.100.99");

  const ipv6Req = new Request("http://localhost/api/advice", {
    headers: { "x-real-ip": "2001:db8::1" },
  });
  assert.equal(getClientIp(ipv6Req), "2001:db8::1");

  const malformedReq = new Request("http://localhost/api/advice", {
    headers: { "x-forwarded-for": "not-an-ip, also-bad" },
  });
  assert.equal(getClientIp(malformedReq), "unknown");

  const emptyReq = new Request("http://localhost/api/advice");
  assert.equal(getClientIp(emptyReq), "unknown");
});
