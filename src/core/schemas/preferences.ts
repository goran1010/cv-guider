import * as z from "zod";
import { textSchema, textUpTo } from "./common.ts";

// the languages a CV can be written in; each needs its labels in cv/labels.ts
export const CV_LANGUAGES = ["en"] as const;

export type CvLanguage = (typeof CV_LANGUAGES)[number];

// about 2,000 and 500 tokens: they go to the AI with the profile and the guidelines,
// and Groq's free plan takes 8,000 tokens a minute
export const JOB_DESCRIPTION_MAX_LENGTH = 8_000;
export const CUSTOM_INSTRUCTIONS_MAX_LENGTH = 2_000;

export const cvPreferencesSchema = z.strictObject({
  targetRole: textSchema.optional(),
  jobDescription: textUpTo(JOB_DESCRIPTION_MAX_LENGTH).optional(),
  market: textSchema.optional(),
  language: z.enum(CV_LANGUAGES, {
    error: "CVs can only be in English (en) for now",
  }),
  length: z.enum(["one-page", "two-pages", "auto"]),
  tone: textSchema.optional(),
  templateId: textSchema,
  customInstructions: textUpTo(CUSTOM_INSTRUCTIONS_MAX_LENGTH).optional(),
});

export type CvPreferences = z.infer<typeof cvPreferencesSchema>;
