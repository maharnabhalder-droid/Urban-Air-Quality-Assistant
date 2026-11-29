/** GET /api/cities route handler: rate limit -> validate -> search -> respond. */

import { NextResponse } from "next/server";
import { RateLimitError, ValidationError, toHttpResponse } from "../../../lib/errors/appErrors.mjs";
import { CityQuerySchema } from "../../../lib/schemas/adviceSchemas.mjs";
import { searchCities } from "../../../lib/services/airClient.mjs";
import { citiesLimiter } from "../../../lib/utils/rateLimit.mjs";
import { getClientIp } from "../../../lib/utils/requestUtils.mjs";

export async function GET(request) {
  try {
    if (citiesLimiter.isLimited(getClientIp(request))) {
      throw new RateLimitError("Too many city searches. Please wait a moment.");
    }
    const { searchParams } = new URL(request.url);
    const parsed = CityQuerySchema.safeParse(searchParams.get("q") || "");
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message || "Invalid city query.");
    }
    const cities = await searchCities(parsed.data);
    return NextResponse.json(cities);
  } catch (err) {
    const mapped = toHttpResponse(err);
    return NextResponse.json(mapped.body, { status: mapped.status });
  }
}
