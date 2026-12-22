import { describe, expect, test } from "vitest";
import { issuePaths } from "../../../../src/core/testing/issues.ts";
import { itemAt, sampleDraft } from "../../../../src/core/testing/samples.ts";
import { cvDraftSchema } from "../../../../src/core/schemas/draft.ts";

describe("cvDraftSchema", () => {
  test("accepts the sample draft, which has every kind of section shape", () => {
    expect(issuePaths(cvDraftSchema, sampleDraft())).toEqual([]);
  });

  test("accepts a draft that hides the photo", () => {
    const draft = sampleDraft();
    draft.hidePhoto = true;

    expect(issuePaths(cvDraftSchema, draft)).toEqual([]);
  });

  test("accepts the same kind of section twice", () => {
    const draft = sampleDraft();
    draft.sections.push({
      kind: "projects",
      title: "Personal projects",
      items: [],
    });

    expect(issuePaths(cvDraftSchema, draft)).toEqual([]);
  });

  test("rejects a project ID in a work section", () => {
    const draft = sampleDraft();
    draft.sections[1] = {
      kind: "work",
      items: [{ profileItemId: "proj_e5f6g7h8", bullets: [] }],
    };

    expect(issuePaths(cvDraftSchema, draft)).toEqual([
      "sections.1.items.0.profileItemId",
    ]);
  });

  test("rejects bullets on a language", () => {
    const draft = sampleDraft();
    draft.sections[4] = {
      kind: "languages",
      items: [
        Object.assign(
          { profileItemId: "lang_y5z6a7b8" },
          { bullets: ["Fluent"] },
        ),
      ],
    };

    expect(issuePaths(cvDraftSchema, draft)).toEqual(["sections.4.items.0"]);
  });

  test("rejects bullet items in a skills section", () => {
    const draft = sampleDraft();
    draft.sections[3] = Object.assign(
      { kind: "skills" as const, groups: [] },
      { items: [] },
    );

    expect(issuePaths(cvDraftSchema, draft)).toEqual(["sections.3"]);
  });

  test("rejects a blank headline", () => {
    const draft = sampleDraft();
    draft.headline = "";

    expect(issuePaths(cvDraftSchema, draft)).toEqual(["headline"]);
  });

  test("rejects invalid preferences", () => {
    const draft = sampleDraft();
    Object.assign(draft.preferences, { language: "sr-Latn" });

    expect(issuePaths(cvDraftSchema, draft)).toEqual(["preferences.language"]);
  });

  test("rejects a missing update time", () => {
    const draft = sampleDraft();
    Reflect.deleteProperty(draft, "updatedAt");

    expect(issuePaths(cvDraftSchema, draft)).toEqual(["updatedAt"]);
  });

  test("rejects an unknown section kind", () => {
    const draft = sampleDraft();
    Object.assign(itemAt(draft.sections), { kind: "hobbies" });

    expect(issuePaths(cvDraftSchema, draft)).not.toEqual([]);
  });
});
