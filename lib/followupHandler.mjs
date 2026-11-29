import {
  AdvisorConfigurationError,
  AdvisorServiceError,
  answerFollowUp,
} from "./advisor.mjs";
import {
  AirQualityServiceError,
  CityNotFoundError,
  fetchAirQuality,
} from "./air.mjs";
import { followupLimiter } from "./rateLimit.mjs";
import { FollowUpRequestSchema } from "./schemas.mjs";

export async function handleFollowUpRequest(
  rawBody,
  clientIp = "unknown",
  deps = { fetchAirQuality, answerFollowUp },
) {
  if (followupLimiter.isLimited(clientIp)) {
    return {
      status: 429,
      body: { detail: "Too many follow-up questions. Please wait a minute." },
    };
  }

  const parsed = FollowUpRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 422,
      body: { detail: "Invalid follow-up question or profile." },
    };
  }

  let airQuality;
  try {
    airQuality = await deps.fetchAirQuality(parsed.data);
    const answer = await deps.answerFollowUp(
      airQuality,
      parsed.data.profile,
      parsed.data.question,
      parsed.data.history,
    );
    return { status: 200, body: { answer } };
  } catch (err) {
    if (err instanceof CityNotFoundError) {
      return { status: 404, body: { detail: err.message } };
    }
    if (err instanceof AdvisorConfigurationError || err instanceof AdvisorServiceError) {
      return {
        status: 200,
        body: {
          answer:
            `AI follow-up is temporarily unavailable. With ${airQuality.category} air today, ` +
            `prioritize ${airQuality.best_window} for outdoor errands and keep windows sealed during ${airQuality.avoid_window}.`,
          degraded: true,
        },
      };
    }
    if (err instanceof AirQualityServiceError) {
      return { status: 502, body: { detail: err.message } };
    }
    return { status: 500, body: { detail: "An unexpected error occurred." } };
  }
}
