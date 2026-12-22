import { describe, expect, test } from "vitest";
import { issuePaths } from "../../../../src/core/testing/issues.ts";
import { samplePreferences } from "../../../../src/core/testing/samples.ts";
import {
  CUSTOM_INSTRUCTIONS_MAX_LENGTH,
  cvPreferencesSchema,
  JOB_DESCRIPTION_MAX_LENGTH,
} from "../../../../src/core/schemas/preferences.ts";

describe("cvPreferencesSchema", () => {
  test("accepts the sample preferences", () => {
    expect(issuePaths(cvPreferencesSchema, samplePreferences())).toEqual([]);
  });

  test("rejects a language other than English", () => {
    const preferences = samplePreferences();
    Object.assign(preferences, { language: "sr-Latn" });

    expect(issuePaths(cvPreferencesSchema, preferences)).toEqual(["language"]);
  });

  test("rejects a language name instead of its code", () => {
    const preferences = samplePreferences();
    Object.assign(preferences, { language: "English" });

    expect(issuePaths(cvPreferencesSchema, preferences)).toEqual(["language"]);
  });

  test("rejects an unknown length", () => {
    const preferences = samplePreferences();
    Object.assign(preferences, { length: "three-pages" });

    expect(issuePaths(cvPreferencesSchema, preferences)).toEqual(["length"]);
  });

  test("rejects a missing template", () => {
    const preferences = samplePreferences();
    Reflect.deleteProperty(preferences, "templateId");

    expect(issuePaths(cvPreferencesSchema, preferences)).toEqual([
      "templateId",
    ]);
  });

  test.each([
    ["jobDescription", JOB_DESCRIPTION_MAX_LENGTH],
    ["customInstructions", CUSTOM_INSTRUCTIONS_MAX_LENGTH],
  ] as const)("caps the length of %s", (field, max) => {
    const atCap = samplePreferences();
    atCap[field] = "a".repeat(max);
    const overCap = samplePreferences();
    overCap[field] = "a".repeat(max + 1);

    expect(issuePaths(cvPreferencesSchema, atCap)).toEqual([]);
    expect(issuePaths(cvPreferencesSchema, overCap)).toEqual([field]);
  });

  test("says how long a text over its cap is", () => {
    const result = cvPreferencesSchema.safeParse({
      ...samplePreferences(),
      jobDescription: "a".repeat(9_120),
    });

    expect(result.error?.issues[0]?.message).toBe(
      "Too long: at most 8,000 characters, and this has 9,120",
    );
  });
});
