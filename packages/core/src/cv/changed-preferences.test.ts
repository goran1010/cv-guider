import { describe, expect, it } from "vitest";
import type { CvDraft } from "../schemas/draft.ts";
import { fixtureDraft, FIXTURE_TIME } from "../testing/fixtures.ts";
import { changedPreferences } from "./changed-preferences.ts";

const draft = fixtureDraft("graduate");

const writtenFor = (
  change: Partial<CvDraft["preferences"]> = {},
): NonNullable<CvDraft["writtenBy"]> => ({
  at: FIXTURE_TIME,
  recommendations: [],
  guidelineIds: [],
  requests: [],
  preferences: { ...draft.preferences, ...change },
});

describe("changedPreferences", () => {
  it("finds nothing on a CV the AI didn't write", () => {
    expect(changedPreferences(draft)).toEqual([]);
  });

  it("finds nothing while the CV is for the same thing", () => {
    expect(changedPreferences({ ...draft, writtenBy: writtenFor() })).toEqual(
      [],
    );
  });

  it("names what's changed, added or removed since", () => {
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

  it("goes by the version that waits for a decision, when there's one", () => {
    expect(
      changedPreferences({
        ...draft,
        writtenBy: writtenFor({ targetRole: "Something else" }),
        suggestion: { writtenBy: writtenFor(), sections: [] },
      }),
    ).toEqual([]);
  });

  it("says nothing about a CV from before this was kept", () => {
    const { preferences: _, ...writtenBy } = writtenFor();
    expect(changedPreferences({ ...draft, writtenBy })).toEqual([]);
  });
});
