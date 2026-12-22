import { describe, expect, test } from "vitest";
import type { CvDraft } from "../../../../src/core/schemas/draft.ts";
import {
  fixtureDraft,
  FIXTURE_TIME,
} from "../../../../src/core/testing/fixtures.ts";
import { changedPreferences } from "../../../../src/core/cv/changedPreferences.ts";

const draft = fixtureDraft("graduate");

function writtenFor(
  change: Partial<CvDraft["preferences"]> = {},
): NonNullable<CvDraft["writtenBy"]> {
  return {
    at: FIXTURE_TIME,
    recommendations: [],
    guidelineIds: [],
    requests: [],
    preferences: { ...draft.preferences, ...change },
  };
}

describe("changedPreferences", () => {
  test("finds nothing on a CV the AI didn't write", () => {
    expect(changedPreferences(draft)).toEqual([]);
  });

  test("finds nothing while the CV is for the same thing", () => {
    expect(changedPreferences({ ...draft, writtenBy: writtenFor() })).toEqual(
      [],
    );
  });

  test("names what's changed, added or removed since", () => {
    expect(
      changedPreferences({
        ...draft,
        writtenBy: writtenFor({
          targetRole: "Something else",
          length: "two-pages",
          tone: "Formal",
        }),
      }),
    ).toEqual(["targetRole", "length", "tone"]);
  });

  test("goes by the version that waits for a decision, when there's one", () => {
    expect(
      changedPreferences({
        ...draft,
        writtenBy: writtenFor({ targetRole: "Something else" }),
        suggestion: { writtenBy: writtenFor(), sections: [] },
      }),
    ).toEqual([]);
  });

  test("says nothing about a CV from before this was kept", () => {
    const { preferences: _, ...writtenBy } = writtenFor();
    expect(changedPreferences({ ...draft, writtenBy })).toEqual([]);
  });
});
