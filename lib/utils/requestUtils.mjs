/** Shared HTTP request helpers for IP extraction, bounded JSON parsing, and POST routes. */

import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { HTTP_STATUS, MAX_BODY_BYTES } from "../config/constants.mjs";
import { PayloadTooLargeError, ValidationError, toHttpResponse } from "../errors/appErrors.mjs";

/**
 * Extract a validated client IP without trusting spoofable leftmost x-forwarded-for hops.
 * @param {Request & { ip?: string }} request
 * @returns {string}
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
 * @returns {Promise<any>}
 * @throws {PayloadTooLargeError | ValidationError}
 */
export async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new PayloadTooLargeError("Request payload too large.");
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch {
    throw new ValidationError("Unable to read request body.", HTTP_STATUS.BAD_REQUEST);
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new PayloadTooLargeError("Request payload too large.");
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new ValidationError("Invalid JSON payload.", HTTP_STATUS.BAD_REQUEST);
  }
}

/**
 * Shared JSON POST route wrapper: read body -> orchestrate -> return NextResponse.
 * @param {Request} request
 * @param {(rawBody: unknown, clientIp: string) => Promise<{ status: number, body: object }>} handler
 * @returns {Promise<NextResponse>}
 */
export async function handleJsonPost(request, handler) {
  try {
    const rawBody = await readJsonBody(request);
    const result = await handler(rawBody, getClientIp(request));
    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    const mapped = toHttpResponse(err);
    return NextResponse.json(mapped.body, { status: mapped.status });
  }
}
