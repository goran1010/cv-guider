import { describe, expect, test } from "vitest";
import { issuePaths, withChange } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleGuidelines,
} from "../../../../src/core/testing/samples.ts";
import {
  guidelineSchema,
  type Guideline,
} from "../../../../src/core/schemas/guideline.ts";

function guidelineIssues(
  index: number,
  change: (guideline: Guideline) => void = () => undefined,
) {
  return issuePaths(
    guidelineSchema,
    withChange(itemAt(sampleGuidelines(), index), change),
  );
}

describe("guidelineSchema", () => {
  test.each([
    [0, "default-pack"],
    [1, "user"],
    [2, "extracted"],
  ])("accepts sample %i, a %s guideline", (index) => {
    expect(guidelineIssues(index)).toEqual([]);
  });

  test("accepts a user guideline with no source", () => {
    expect(
      guidelineIssues(1, (g) => {
        Reflect.deleteProperty(g, "resourceId");
      }),
    ).toEqual([]);
  });

  test.each<[string, number, (guideline: Guideline) => void, string]>([
    [
      "an extracted guideline without its source",
      2,
      (g) => {
        Reflect.deleteProperty(g, "resourceId");
      },
      "resourceId",
    ],
    [
      "a default-pack guideline without its source",
      0,
      (g) => {
        Reflect.deleteProperty(g, "resourceId");
      },
      "resourceId",
    ],
    [
      "a source ID of the wrong kind",
      2,
      (g) => {
        g.resourceId = "gl_a1b2c3d4";
      },
      "resourceId",
    ],
    [
      "an unknown category",
      0,
      (g) => {
        Object.assign(g, { category: "fonts" });
      },
      "category",
    ],
    [
      "blank text",
      0,
      (g) => {
        g.text = "  ";
      },
      "text",
    ],
  ])("rejects %s", (_case, index, change, path) => {
    expect(guidelineIssues(index, change)).toEqual([path]);
  });
});
