import * as z from "zod";
import { textSchema } from "./common.ts";

// the languages a CV can be written in; each needs its labels in cv/labels.ts
export const CV_LANGUAGES = ["en"] as const;

export type CvLanguage = (typeof CV_LANGUAGES)[number];

export const cvPreferencesSchema = z.strictObject({
  targetRole: textSchema.optional(),
  jobDescription: textSchema.optional(),
  market: textSchema.optional(),
  language: z.enum(CV_LANGUAGES, {
    error: "CVs can only be in English (en) for now",
  }),
  length: z.enum(["one-page", "two-pages", "auto"]),
  tone: textSchema.optional(),
  templateId: textSchema,
  customInstructions: textSchema.optional(),
});

export type CvPreferences = z.infer<typeof cvPreferencesSchema>;
