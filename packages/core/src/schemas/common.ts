import * as z from "zod";

export const textSchema = z
  .string()
  .regex(/\S/, { error: "Must not be blank" });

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
