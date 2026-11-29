/** GET /api/health route handler with lightweight per-IP rate limiting. */

import { NextResponse } from "next/server";
import { RateLimitError, toHttpResponse } from "../../../lib/errors/appErrors.mjs";
import { healthLimiter } from "../../../lib/utils/rateLimit.mjs";
import { getClientIp } from "../../../lib/utils/requestUtils.mjs";

export async function GET(request) {
  try {
    if (request && healthLimiter.isLimited(getClientIp(request))) {
      throw new RateLimitError("Too many health check requests.");
    }
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    const mapped = toHttpResponse(err);
    return NextResponse.json(mapped.body, { status: mapped.status });
  }
}
