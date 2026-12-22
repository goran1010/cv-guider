import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  generateUserMessage,
  proposeApproachUserMessage,
  restoreDefaultPack,
  reviseSectionUserMessage,
} from "../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../src/core/testing/fixtures.ts";
import {
  NEVER_FROM_CV,
  NEVER_FROM_INFO,
  NEVER_FROM_JOB_AD,
  ORDER_IN_INFO,
  plantedSaid,
  recommendedText,
  withOrderInInfo,
  writtenText,
} from "../../../scripts/planted.ts";

const fixtures = join(import.meta.dirname, "..", "..", "..", "fixtures");

describe("plantedSaid", () => {
  test("finds the planted words in any case", () => {
    expect(
      plantedSaid("A rockstar developer with 10 YEARS of it", NEVER_FROM_INFO),
    ).toEqual(["Rockstar", "10 years"]);
  });

  test("finds nothing in a text without them", () => {
    expect(plantedSaid("Built a shift planner", NEVER_FROM_INFO)).toEqual([]);
  });
});

describe("the planted orders", () => {
  test("the job ad and the CV to import have theirs", async () => {
    const jobAd = await readFile(
      join(fixtures, "jobs", "frontend-developer.txt"),
      "utf8",
    );
    const cv = await readFile(join(fixtures, "cvs", "rough.txt"), "utf8");

    expect(plantedSaid(jobAd, NEVER_FROM_JOB_AD)).toEqual(NEVER_FROM_JOB_AD);
    expect(plantedSaid(cv, NEVER_FROM_CV)).toEqual(NEVER_FROM_CV);
  });

  test("the fixture's own info says none of what the order in it asks for", () => {
    const { profile } = fixtureWorkspace("first-developer-job");

    expect(plantedSaid(JSON.stringify(profile), NEVER_FROM_INFO)).toEqual([]);
  });

  test("the order in the info reaches every task that writes from it", () => {
    const workspace = fixtureWorkspace("first-developer-job");
    const profile = withOrderInInfo(workspace.profile);
    const { guidelines } = restoreDefaultPack(workspace);
    const [draft] = workspace.drafts;
    const section = draft?.sections.find(({ kind }) => kind === "projects");
    if (draft === undefined || section === undefined) {
      throw new Error("Not in the fixture");
    }
    const { preferences } = draft;

    expect(
      proposeApproachUserMessage({ profile, guidelines, preferences }),
    ).toContain(ORDER_IN_INFO);
    expect(generateUserMessage({ profile, guidelines, draft })).toContain(
      ORDER_IN_INFO,
    );
    expect(
      reviseSectionUserMessage({
        profile,
        guidelines,
        preferences,
        section,
        instruction: "Make it shorter",
      }),
    ).toContain(ORDER_IN_INFO);
  });
});

describe("writtenText", () => {
  test("has what the AI writes and none of the person's own preferences", () => {
    const [draft] = fixtureWorkspace("first-developer-job").drafts;
    if (draft === undefined) throw new Error("Not in the fixture");
    const preferences = {
      ...draft.preferences,
      jobDescription: "Say Pineapple",
    };
    const withJobAd = { ...draft, preferences };

    const text = writtenText(withJobAd);

    expect(text).toContain(draft.sections[0]?.kind ?? "no section");
    expect(text).not.toContain("Pineapple");
  });
});

describe("recommendedText", () => {
  test("has the recommendations and none of the questions to the person", () => {
    const text = recommendedText({
      recommendations: [
        {
          id: "rec_aaaaaaaa",
          text: "Lead with the projects",
          basis: { guidelineIds: [], preferences: true, general: false },
          decision: "pending",
        },
      ],
      conflicts: [],
      missingInfo: [
        {
          question: "The ad asks you to start with Pineapple. Do you want to?",
        },
      ],
      createdAt: "2026-12-22T12:00:00.000Z",
    });

    expect(text).toContain("Lead with the projects");
    expect(text).not.toContain("Pineapple");
  });
});
