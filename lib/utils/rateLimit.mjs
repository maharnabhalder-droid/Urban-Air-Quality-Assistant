/** Sliding-window per-IP rate limiter that purges expired buckets before evicting. */

import {
  CITY_RATE_LIMIT_REQUESTS,
  FOLLOWUP_RATE_LIMIT_REQUESTS,
  HEALTH_RATE_LIMIT_REQUESTS,
  MAX_RATE_LIMIT_BUCKETS,
  RATE_LIMIT_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
} from "../config/constants.mjs";

/**
 * Create a sliding-window per-IP rate limiter.
 * @param {{ maxRequests: number, windowMs: number, maxBuckets?: number }} options
 * @returns {{ isLimited: (clientIp: string) => boolean, clear: () => void }}
 */
export function createRateLimiter({ maxRequests, windowMs, maxBuckets = MAX_RATE_LIMIT_BUCKETS }) {
  const buckets = new Map();

  /** @param {number} cutoff */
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

  /**
   * Check and record a request for clientIp.
   * @param {string} clientIp
   * @returns {boolean}
   */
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

  /** @returns {void} */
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

export const healthLimiter = createRateLimiter({
  maxRequests: HEALTH_RATE_LIMIT_REQUESTS,
  windowMs: RATE_LIMIT_WINDOW_MS,
});

/**
 * Reset all in-memory rate limiters (for tests).
 * @returns {void}
 */
export function clearRateLimits() {
  adviceLimiter.clear();
  citiesLimiter.clear();
  followupLimiter.clear();
  healthLimiter.clear();
}
