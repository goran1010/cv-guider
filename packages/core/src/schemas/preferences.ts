import * as z from "zod";
import { languageTagSchema, textSchema } from "./common.ts";

export const cvPreferencesSchema = z.strictObject({
  targetRole: textSchema.optional(),
  jobDescription: textSchema.optional(),
  market: textSchema.optional(),
  language: languageTagSchema,
  length: z.enum(["one-page", "two-pages", "auto"]),
  tone: textSchema.optional(),
  templateId: textSchema,
  customInstructions: textSchema.optional(),
});

export type CvPreferences = z.infer<typeof cvPreferencesSchema>;
