import { describe, expect, test } from "vitest";
import { issuePaths, withChange } from "../../../../src/core/testing/issues.ts";
import { itemAt, sampleDraft } from "../../../../src/core/testing/samples.ts";
import {
  cvDraftSchema,
  type CvDraft,
} from "../../../../src/core/schemas/draft.ts";

function draftIssues(change: (draft: CvDraft) => void = () => undefined) {
  return issuePaths(cvDraftSchema, withChange(sampleDraft(), change));
}

describe("cvDraftSchema", () => {
  test("accepts the sample draft, which has every kind of section shape", () => {
    expect(draftIssues()).toEqual([]);
  });

  test("accepts a draft that hides the photo", () => {
    expect(
      draftIssues((d) => {
        d.hidePhoto = true;
      }),
    ).toEqual([]);
  });

  test("accepts the same kind of section twice", () => {
    expect(
      draftIssues((d) => {
        d.sections.push({
          kind: "projects",
          title: "Personal projects",
          items: [],
        });
      }),
    ).toEqual([]);
  });

  test.each<[string, (draft: CvDraft) => void, string]>([
    [
      "a project ID in a work section",
      (d) => {
        d.sections[1] = {
          kind: "work",
          items: [{ profileItemId: "proj_e5f6g7h8", bullets: [] }],
        };
      },
      "sections.1.items.0.profileItemId",
    ],
    [
      "bullets on a language",
      (d) => {
        d.sections[4] = {
          kind: "languages",
          items: [
            Object.assign(
              { profileItemId: "lang_y5z6a7b8" },
              { bullets: ["Fluent"] },
            ),
          ],
        };
      },
      "sections.4.items.0",
    ],
    [
      "bullet items in a skills section",
      (d) => {
        d.sections[3] = Object.assign(
          { kind: "skills" as const, groups: [] },
          { items: [] },
        );
      },
      "sections.3",
    ],
    [
      "a blank headline",
      (d) => {
        d.headline = "";
      },
      "headline",
    ],
    [
      "invalid preferences",
      (d) => {
        Object.assign(d.preferences, { language: "sr-Latn" });
      },
      "preferences.language",
    ],
    [
      "a missing update time",
      (d) => {
        Reflect.deleteProperty(d, "updatedAt");
      },
      "updatedAt",
    ],
  ])("rejects %s", (_case, change, path) => {
    expect(draftIssues(change)).toEqual([path]);
  });

  test("rejects an unknown section kind", () => {
    expect(
      draftIssues((d) => {
        Object.assign(itemAt(d.sections), { kind: "hobbies" });
      }),
    ).not.toEqual([]);
  });
});
