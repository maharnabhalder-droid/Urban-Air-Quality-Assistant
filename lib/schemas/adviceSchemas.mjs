/** Zod request and response schemas for air quality advice and follow-up chat. */

import { z } from "zod";
import {
  CITY_MAX_LENGTH,
  CITY_MIN_LENGTH,
  FOLLOWUP_MAX_LENGTH,
  FOLLOWUP_MIN_LENGTH,
  MAX_HISTORY_ITEMS,
  MAX_SUGGESTIONS_PER_SECTION,
  NOTE_MAX_LENGTH,
} from "../config/constants.mjs";

const CONTROL_CHAR_REGEX = /[\x00-\x1f\x7f]/g;
const CITY_ALLOWED_REGEX = /^[\p{L}\p{N}\s,.'()-]+$/u;

export const HouseholdEnum = z.enum(["general", "kids", "elderly", "asthma_sensitive"]);
export const CommuteModeEnum = z.enum([
  "walking",
  "cycling",
  "public_transit",
  "car",
  "two_wheeler",
  "work_from_home",
]);
export const HomeTypeEnum = z.enum([
  "no_ac_purifier",
  "ac_only",
  "purifier_available",
  "ac_and_purifier",
]);
export const BudgetEnum = z.enum(["low", "medium", "high"]);
export const LanguageEnum = z.enum(["en", "hi", "pa", "bn"]);

const OptionalNoteSchema = z
  .string()
  .max(NOTE_MAX_LENGTH)
  .transform((val) => val.replace(CONTROL_CHAR_REGEX, "").trim())
  .transform((val) => (val.length > 0 ? val : undefined))
  .optional()
  .nullable()
  .transform((val) => val ?? undefined);

export const LifestyleProfileSchema = z.object({
  household: HouseholdEnum,
  commute_mode: CommuteModeEnum,
  home_type: HomeTypeEnum,
  budget: BudgetEnum,
  language: LanguageEnum.optional().default("en"),
  note: OptionalNoteSchema,
});

export const CityQuerySchema = z
  .string()
  .transform((val) => val.replace(CONTROL_CHAR_REGEX, "").trim())
  .refine((val) => val.length >= CITY_MIN_LENGTH && val.length <= CITY_MAX_LENGTH, {
    message: "Query must be between 2 and 80 characters.",
  })
  .refine((val) => CITY_ALLOWED_REGEX.test(val), {
    message: "Query contains unsupported characters.",
  });

const CityStringSchema = z
  .string()
  .max(CITY_MAX_LENGTH)
  .transform((val) => val.replace(CONTROL_CHAR_REGEX, "").trim())
  .refine((val) => val.length === 0 || CITY_ALLOWED_REGEX.test(val), {
    message: "City name contains unsupported characters.",
  })
  .transform((val) => (val.length > 0 ? val : undefined))
  .optional();

/**
 * Validate that either a city name or a full coordinate pair is supplied.
 * @param {{ city?: string, latitude?: number, longitude?: number }} data
 * @param {z.RefinementCtx} ctx
 */
function validateLocationFields(data, ctx) {
  const hasCity = Boolean(data.city);
  const hasLat = typeof data.latitude === "number";
  const hasLon = typeof data.longitude === "number";
  if (hasLat !== hasLon) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Both latitude and longitude are required when using coordinates.",
    });
  }
  if (!hasCity && !(hasLat && hasLon)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Provide either a city name or both latitude and longitude.",
    });
  }
}

export const AdviceRequestSchema = z
  .object({
    city: CityStringSchema.nullable().transform((val) => val ?? undefined),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    profile: LifestyleProfileSchema,
  })
  .superRefine(validateLocationFields);

export const FollowUpRequestSchema = z
  .object({
    city: CityStringSchema.nullable().transform((val) => val ?? undefined),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    profile: LifestyleProfileSchema,
    question: z
      .string()
      .transform((val) => val.replace(CONTROL_CHAR_REGEX, "").trim())
      .refine((val) => val.length >= FOLLOWUP_MIN_LENGTH && val.length <= FOLLOWUP_MAX_LENGTH, {
        message: "Question must be between 2 and 200 characters.",
      }),
    history: z
      .array(
        z.object({
          role: z.enum(["user", "assistant"]),
          text: z
            .string()
            .max(400)
            .transform((val) => val.replace(CONTROL_CHAR_REGEX, "").trim()),
        }),
      )
      .max(MAX_HISTORY_ITEMS)
      .optional()
      .default([]),
  })
  .superRefine(validateLocationFields);

export const ImpactLevelEnum = z.enum(["Low", "Medium", "High"]);
export const CategoryTagEnum = z.enum([
  "hepa_purifier",
  "seal_drafts",
  "shift_window",
  "transit_swap",
  "clean_cooking",
]);

export const SuggestionItemSchema = z.object({
  title: z.string().min(1).max(120),
  action: z.string().min(1).max(400),
  impact: z.string().min(1).max(400),
  category_tag: CategoryTagEnum.optional(),
  health_level: ImpactLevelEnum.optional(),
  emissions_level: ImpactLevelEnum.optional(),
  impact_summary: z.string().max(200).optional(),
});

export const AdviceSectionsSchema = z.object({
  daily_routines: z.array(SuggestionItemSchema).min(1).max(MAX_SUGGESTIONS_PER_SECTION),
  indoor_hacks: z.array(SuggestionItemSchema).min(1).max(MAX_SUGGESTIONS_PER_SECTION),
  sustainable_alternatives: z.array(SuggestionItemSchema).min(1).max(MAX_SUGGESTIONS_PER_SECTION),
});
