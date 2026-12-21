import { describe, expect, test } from "vitest";
import { issuePaths, withChange } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleApproach,
} from "../../../../src/core/testing/samples.ts";
import {
  cvApproachSchema,
  type CvApproach,
} from "../../../../src/core/schemas/approach.ts";

function approachIssues(
  change: (approach: CvApproach) => void = () => undefined,
) {
  return issuePaths(cvApproachSchema, withChange(sampleApproach(), change));
}

describe("cvApproachSchema", () => {
  test("accepts the sample approach", () => {
    expect(approachIssues()).toEqual([]);
  });

  test.each<[string, (approach: CvApproach) => void, string]>([
    [
      "a recommendation with no basis",
      (a) => {
        itemAt(a.recommendations).basis = {
          guidelineIds: [],
          preferences: false,
          general: false,
        };
      },
      "recommendations.0.basis",
    ],
    [
      "a profile item ID where a guideline ID belongs",
      (a) => {
        itemAt(a.recommendations).basis.guidelineIds = ["work_a1b2c3d4"];
      },
      "recommendations.0.basis.guidelineIds.0",
    ],
    [
      "a recommendation ID used twice",
      (a) => {
        itemAt(a.recommendations, 1).id = itemAt(a.recommendations).id;
      },
      "recommendations.1.id",
    ],
    [
      "an unknown decision",
      (a) => {
        Object.assign(itemAt(a.recommendations), { decision: "maybe" });
      },
      "recommendations.0.decision",
    ],
    [
      "a guideline ID where a profile item belongs",
      (a) => {
        itemAt(a.missingInfo).profileItemId = "gl_a1b2c3d4";
      },
      "missingInfo.0.profileItemId",
    ],
  ])("rejects %s", (_case, change, path) => {
    expect(approachIssues(change)).toEqual([path]);
  });
});
