import { isIP } from "node:net";
import { MAX_BODY_BYTES } from "./config.mjs";

/**
 * Extract a validated client IP without trusting spoofable leftmost x-forwarded-for hops.
 * Prefers platform-provided request.ip / x-real-ip, then rightmost hop of x-forwarded-for.
 * @param {Request & { ip?: string }} request
 */
export function getClientIp(request) {
  const platformIp = typeof request?.ip === "string" ? request.ip.trim() : "";
  if (platformIp && isIP(platformIp)) return platformIp;

  const realIp = request.headers.get("x-real-ip")?.trim() || "";
  if (realIp && isIP(realIp)) return realIp;

  const xff = request.headers.get("x-forwarded-for") || "";
  if (xff) {
    const hops = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (let i = hops.length - 1; i >= 0; i -= 1) {
      if (isIP(hops[i])) return hops[i];
    }
  }

  return "unknown";
}

/**
 * Safely read and parse a JSON body with a strict byte limit.
 * @param {Request} request
 * @param {number} [maxBytes]
 */
export async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { errorStatus: 413, errorDetail: "Request payload too large." };
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch {
    return { errorStatus: 400, errorDetail: "Unable to read request body." };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return { errorStatus: 413, errorDetail: "Request payload too large." };
  }

  try {
    return { data: JSON.parse(rawText) };
  } catch {
    return { errorStatus: 400, errorDetail: "Invalid JSON payload." };
  }
}
