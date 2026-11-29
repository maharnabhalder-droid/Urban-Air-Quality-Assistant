import {
  CITY_RATE_LIMIT_REQUESTS,
  FOLLOWUP_RATE_LIMIT_REQUESTS,
  RATE_LIMIT_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
} from "./config.mjs";

// Cap at 2048 distinct IPs per limiter to bound memory while preventing easy eviction.
const MAX_RATE_LIMIT_BUCKETS = 2048;

/**
 * Create a sliding-window per-IP rate limiter that purges expired buckets before evicting.
 * @param {{ maxRequests: number, windowMs: number, maxBuckets?: number }} options
 */
export function createRateLimiter({
  maxRequests,
  windowMs,
  maxBuckets = MAX_RATE_LIMIT_BUCKETS,
}) {
  const buckets = new Map();

  function purgeExpired(cutoff) {
    for (const [ip, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        buckets.delete(ip);
      } else {
        buckets.set(ip, fresh);
      }
    }
  }

  function isLimited(clientIp) {
    const now = Date.now();
    const cutoff = now - windowMs;

    if (!buckets.has(clientIp) && buckets.size >= maxBuckets) {
      purgeExpired(cutoff);
      if (buckets.size >= maxBuckets) {
        const oldestIp = buckets.keys().next().value;
        if (oldestIp !== undefined) buckets.delete(oldestIp);
      }
    }

    const timestamps = (buckets.get(clientIp) || []).filter((ts) => ts > cutoff);
    if (timestamps.length >= maxRequests) {
      buckets.set(clientIp, timestamps);
      return true;
    }

    timestamps.push(now);
    buckets.set(clientIp, timestamps);
    return false;
  }

  function clear() {
    buckets.clear();
  }

  return { isLimited, clear };
}

export const adviceLimiter = createRateLimiter({
  maxRequests: RATE_LIMIT_REQUESTS,
  windowMs: RATE_LIMIT_WINDOW_MS,
});

export const citiesLimiter = createRateLimiter({
  maxRequests: CITY_RATE_LIMIT_REQUESTS,
  windowMs: RATE_LIMIT_WINDOW_MS,
});

export const followupLimiter = createRateLimiter({
  maxRequests: FOLLOWUP_RATE_LIMIT_REQUESTS,
  windowMs: RATE_LIMIT_WINDOW_MS,
});

export function isRateLimited(clientIp) {
  return adviceLimiter.isLimited(clientIp);
}

export function clearRateLimits() {
  adviceLimiter.clear();
  citiesLimiter.clear();
  followupLimiter.clear();
}
