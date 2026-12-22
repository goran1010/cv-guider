import { describe, expect, test } from "vitest";
import {
  cvDraftSchema,
  type CvDraft,
} from "../../../../src/core/schemas/draft.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { newDraft } from "../../../../src/core/cv/newDraft.ts";
import { profileChanges } from "../../../../src/core/cv/profileChanges.ts";
import {
  acceptSuggestion,
  suggestedCv,
  withoutSuggestion,
  withSuggestion,
} from "../../../../src/core/cv/suggestion.ts";

const NOW = new Date("2026-12-20T12:00:00.000Z");
const workspace = fixtureWorkspace("graduate");
const { profile } = workspace;
const [first] = workspace.drafts;
const [project] = profile.projects;
if (!first || !project) throw new Error("Not in the fixture");
const own: CvDraft = { ...first, hidePhoto: true };

const written: CvDraft = {
  id: own.id,
  name: own.name,
  preferences: own.preferences,
  createdAt: own.createdAt,
  updatedAt: own.updatedAt,
  headline: "The AI's headline",
  sections: [
    {
      kind: "projects",
      items: [{ profileItemId: project.id, bullets: ["The AI's words"] }],
    },
  ],
  writtenBy: {
    at: NOW.toISOString(),
    recommendations: [],
    guidelineIds: [],
    requests: [],
  },
};
const waiting = withSuggestion(own, written, profile);

function accept(draft: CvDraft, others: CvDraft[] = []) {
  return acceptSuggestion(
    { ...workspace, drafts: [draft, ...others] },
    draft.id,
    NOW,
  );
}

describe("a suggestion", () => {
  test("is kept with the CV, which stays as it is", () => {
    const { suggestion, ...rest } = waiting;

    expect(rest).toEqual(own);
    expect(suggestion?.headline).toBe("The AI's headline");
    expect(cvDraftSchema.safeParse(waiting).success).toBe(true);
    expect(withoutSuggestion(waiting)).toEqual(own);
  });

  test("is the AI's content with everything else the person's", () => {
    const suggested = suggestedCv(waiting, profile);

    expect(suggested).toMatchObject({
      name: own.name,
      preferences: own.preferences,
      hidePhoto: true,
      headline: "The AI's headline",
      writtenBy: written.writtenBy,
    });
    expect(suggested).not.toHaveProperty("summary");
    expect(suggested).not.toHaveProperty("suggestion");
    expect(suggestedCv(own, profile)).toBeUndefined();
  });

  test("takes the CV's place, and what was there is kept as another CV", () => {
    const { workspace: after, earlier } = accept(waiting);

    const suggested = suggestedCv(waiting, profile);
    expect(after.drafts).toEqual([
      { ...suggested, updatedAt: NOW.toISOString() },
      earlier,
    ]);
    expect(earlier).toEqual({
      ...own,
      id: earlier?.id,
      name: `${own.name} (earlier version)`,
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });
    expect(earlier?.id).not.toBe(own.id);
  });

  test("gives each earlier version a name of its own", () => {
    const before = { ...own, id: "draft_before01" };
    before.name = `${own.name} (earlier version)`;

    expect(accept(waiting, [before]).earlier?.name).toBe(
      `${own.name} (earlier version) 2`,
    );
  });

  test("leaves no earlier version of a CV that only has what's in the profile", () => {
    const fresh = newDraft(profile, { name: "New" });

    const { workspace: after, earlier } = accept(
      withSuggestion(fresh, written, profile),
    );

    expect(earlier).toBeUndefined();
    expect(after.drafts).toHaveLength(1);
  });

  test("changes nothing where there's none", () => {
    expect(accept(own).workspace.drafts).toEqual([own]);
  });

  test("doesn't hide a change to the profile made before the decision", () => {
    const later = structuredClone(profile);
    const changed = later.projects[0];
    if (changed) changed.highlights = ["Used by 900 students"];

    const suggested = suggestedCv(waiting, later);

    expect(suggested && profileChanges(suggested, later)).toMatchObject([
      { type: "other-text", id: project.id, onCv: ["The AI's words"] },
    ]);
  });
});
