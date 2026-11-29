import {
  AdvisorConfigurationError,
  AdvisorServiceError,
  enrichAdviceWithImpacts,
  generateAdvice,
} from "./advisor.mjs";
import {
  AirQualityServiceError,
  CityNotFoundError,
  fetchAirQuality,
} from "./air.mjs";
import { DISCLAIMER_TEXT } from "./constants.mjs";
import { getFallbackAdvice } from "./fallbackAdvice.mjs";
import { isRateLimited } from "./rateLimit.mjs";
import { AdviceRequestSchema } from "./schemas.mjs";

export async function handleAdviceRequest(
  rawBody,
  clientIp = "unknown",
  deps = { fetchAirQuality, generateAdvice },
) {
  if (isRateLimited(clientIp)) {
    return {
      status: 429,
      body: { detail: "Too many requests. Please wait a minute before trying again." },
    };
  }

  const parsed = AdviceRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 422,
      body: { detail: "Invalid location or lifestyle profile." },
    };
  }

  let airQuality;
  try {
    airQuality = await deps.fetchAirQuality(parsed.data);
  } catch (err) {
    if (err instanceof CityNotFoundError) {
      return { status: 404, body: { detail: err.message } };
    }
    if (err instanceof AirQualityServiceError) {
      return { status: 502, body: { detail: err.message } };
    }
    return { status: 500, body: { detail: "An unexpected error occurred." } };
  }

  try {
    const advice = await deps.generateAdvice(airQuality, parsed.data.profile);
    return {
      status: 200,
      body: {
        air_quality: airQuality,
        advice,
        degraded: false,
        disclaimer: DISCLAIMER_TEXT,
      },
    };
  } catch (err) {
    if (err instanceof AdvisorConfigurationError || err instanceof AdvisorServiceError) {
      const fallback = enrichAdviceWithImpacts(getFallbackAdvice(airQuality, parsed.data.profile));
      return {
        status: 200,
        body: {
          air_quality: airQuality,
          advice: fallback,
          degraded: true,
          disclaimer: DISCLAIMER_TEXT,
        },
      };
    }
    return { status: 500, body: { detail: "An unexpected error occurred." } };
  }
}
