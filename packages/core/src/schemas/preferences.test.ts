import { describe, expect, it } from "vitest";
import { issuePaths, withChange } from "../testing/issues.ts";
import { samplePreferences } from "../testing/samples.ts";
import { cvPreferencesSchema, type CvPreferences } from "./preferences.ts";

function preferencesIssues(
  change: (preferences: CvPreferences) => void = () => undefined,
) {
  return issuePaths(
    cvPreferencesSchema,
    withChange(samplePreferences(), change),
  );
}

describe("cvPreferencesSchema", () => {
  it("accepts the sample preferences", () => {
    expect(preferencesIssues()).toEqual([]);
  });

  it.each<[string, (preferences: CvPreferences) => void, string]>([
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
});
