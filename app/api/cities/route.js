import { NextResponse } from "next/server";
import { AirQualityServiceError, searchCities } from "../../../lib/air.mjs";
import { citiesLimiter } from "../../../lib/rateLimit.mjs";
import { getClientIp } from "../../../lib/requestUtils.mjs";

export async function GET(request) {
  const clientIp = getClientIp(request);
  if (citiesLimiter.isLimited(clientIp)) {
    return NextResponse.json(
      { detail: "Too many city searches. Please wait a moment." },
      { status: 429 },
    );
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim();

  if (query.length < 2 || query.length > 80) {
    return NextResponse.json(
      { detail: "Query must be between 2 and 80 characters." },
      { status: 422 },
    );
  }

  try {
    const cities = await searchCities(query);
    return NextResponse.json(cities);
  } catch (err) {
    const message =
      err instanceof AirQualityServiceError
        ? err.message
        : "Unable to search cities right now.";
    return NextResponse.json({ detail: message }, { status: 502 });
  }
}
