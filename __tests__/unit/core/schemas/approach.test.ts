import { describe, expect, test } from "vitest";
import { issuePaths } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleApproach,
} from "../../../../src/core/testing/samples.ts";
import { cvApproachSchema } from "../../../../src/core/schemas/approach.ts";

describe("cvApproachSchema", () => {
  test("accepts the sample approach", () => {
    expect(issuePaths(cvApproachSchema, sampleApproach())).toEqual([]);
  });

  test("rejects a recommendation with no basis", () => {
    const approach = sampleApproach();
    itemAt(approach.recommendations).basis = {
      guidelineIds: [],
      preferences: false,
      general: false,
    };

    expect(issuePaths(cvApproachSchema, approach)).toEqual([
      "recommendations.0.basis",
    ]);
  });

  test("rejects a profile item ID where a guideline ID belongs", () => {
    const approach = sampleApproach();
    itemAt(approach.recommendations).basis.guidelineIds = ["work_a1b2c3d4"];

    expect(issuePaths(cvApproachSchema, approach)).toEqual([
      "recommendations.0.basis.guidelineIds.0",
    ]);
  });

  test("rejects a recommendation ID used twice", () => {
    const approach = sampleApproach();
    itemAt(approach.recommendations, 1).id = itemAt(
      approach.recommendations,
    ).id;

    expect(issuePaths(cvApproachSchema, approach)).toEqual([
      "recommendations.1.id",
    ]);
  });

  test("rejects an unknown decision", () => {
    const approach = sampleApproach();
    Object.assign(itemAt(approach.recommendations), { decision: "maybe" });

    expect(issuePaths(cvApproachSchema, approach)).toEqual([
      "recommendations.0.decision",
    ]);
  });

  test("rejects a guideline ID where a profile item belongs", () => {
    const approach = sampleApproach();
    itemAt(approach.missingInfo).profileItemId = "gl_a1b2c3d4";

    expect(issuePaths(cvApproachSchema, approach)).toEqual([
      "missingInfo.0.profileItemId",
    ]);
  });
});
