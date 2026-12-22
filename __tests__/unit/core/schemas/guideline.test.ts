import { describe, expect, test } from "vitest";
import { issuePaths } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleGuidelines,
} from "../../../../src/core/testing/samples.ts";
import { guidelineSchema } from "../../../../src/core/schemas/guideline.ts";

describe("guidelineSchema", () => {
  test.each([
    [0, "default-pack"],
    [1, "user"],
    [2, "extracted"],
  ])("accepts sample %i, a %s guideline", (index) => {
    expect(
      issuePaths(guidelineSchema, itemAt(sampleGuidelines(), index)),
    ).toEqual([]);
  });

  test("accepts a user guideline with no source", () => {
    const guideline = itemAt(sampleGuidelines(), 1);
    Reflect.deleteProperty(guideline, "resourceId");

    expect(issuePaths(guidelineSchema, guideline)).toEqual([]);
  });

  test("rejects an extracted guideline without its source", () => {
    const guideline = itemAt(sampleGuidelines(), 2);
    Reflect.deleteProperty(guideline, "resourceId");

    expect(issuePaths(guidelineSchema, guideline)).toEqual(["resourceId"]);
  });

  test("rejects a default-pack guideline without its source", () => {
    const guideline = itemAt(sampleGuidelines(), 0);
    Reflect.deleteProperty(guideline, "resourceId");

    expect(issuePaths(guidelineSchema, guideline)).toEqual(["resourceId"]);
  });

  test("rejects a source ID of the wrong kind", () => {
    const guideline = itemAt(sampleGuidelines(), 2);
    guideline.resourceId = "gl_a1b2c3d4";

    expect(issuePaths(guidelineSchema, guideline)).toEqual(["resourceId"]);
  });

  test("rejects an unknown category", () => {
    const guideline = itemAt(sampleGuidelines(), 0);
    Object.assign(guideline, { category: "fonts" });

    expect(issuePaths(guidelineSchema, guideline)).toEqual(["category"]);
  });

  test("rejects blank text", () => {
    const guideline = itemAt(sampleGuidelines(), 0);
    guideline.text = "  ";

    expect(issuePaths(guidelineSchema, guideline)).toEqual(["text"]);
  });
});
