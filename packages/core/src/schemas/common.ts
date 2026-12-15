import * as z from "zod";

// a refinement rather than .regex(): wire schemas use it too, and JSON Schemas sent
// to the AI can't carry a pattern
export const textSchema = z
  .string()
  .refine((value) => /\S/.test(value), { error: "Must not be blank" });

export const partialDateSchema = z
  .string()
  .regex(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/, {
    error: "Expected a date as YYYY or YYYY-MM",
  });

export const timestampSchema = z.iso.datetime();

export const httpUrlSchema = z.url({
  protocol: /^https?$/,
  error: "Expected an http or https URL",
});

function isCanonicalLanguageTag(tag: string): boolean {
  try {
    return Intl.getCanonicalLocales(tag)[0] === tag;
  } catch {
    return false;
  }
}

export const languageTagSchema = z.string().refine(isCanonicalLanguageTag, {
  error: "Expected a language tag such as en or sr-Latn",
});
