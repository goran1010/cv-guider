import { describe, expect, test } from "vitest";
import { issuePaths, withChange } from "../../../../src/core/testing/issues.ts";
import { samplePreferences } from "../../../../src/core/testing/samples.ts";
import {
  CUSTOM_INSTRUCTIONS_MAX_LENGTH,
  cvPreferencesSchema,
  JOB_DESCRIPTION_MAX_LENGTH,
  type CvPreferences,
} from "../../../../src/core/schemas/preferences.ts";

function preferencesIssues(
  change: (preferences: CvPreferences) => void = () => undefined,
) {
  return issuePaths(
    cvPreferencesSchema,
    withChange(samplePreferences(), change),
  );
}

describe("cvPreferencesSchema", () => {
  test("accepts the sample preferences", () => {
    expect(preferencesIssues()).toEqual([]);
  });

  test.each<[string, (preferences: CvPreferences) => void, string]>([
    [
      "a language other than English",
      (p) => {
        Object.assign(p, { language: "sr-Latn" });
      },
      "language",
    ],
    [
      "a language name instead of its code",
      (p) => {
        Object.assign(p, { language: "English" });
      },
      "language",
    ],
    [
      "an unknown length",
      (p) => {
        Object.assign(p, { length: "three-pages" });
      },
      "length",
    ],
    [
      "a missing template",
      (p) => {
        Reflect.deleteProperty(p, "templateId");
      },
      "templateId",
    ],
  ])("rejects %s", (_case, change, path) => {
    expect(preferencesIssues(change)).toEqual([path]);
  });

  test.each([
    ["jobDescription", JOB_DESCRIPTION_MAX_LENGTH],
    ["customInstructions", CUSTOM_INSTRUCTIONS_MAX_LENGTH],
  ] as const)("caps the length of %s", (field, max) => {
    const withLength = (length: number) => (preferences: CvPreferences) => {
      preferences[field] = "a".repeat(length);
    };

    expect(preferencesIssues(withLength(max))).toEqual([]);
    expect(preferencesIssues(withLength(max + 1))).toEqual([field]);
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
