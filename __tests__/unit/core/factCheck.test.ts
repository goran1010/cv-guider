import { describe, expect, test } from "vitest";
import {
  factCheck,
  numberSources,
  type NumberSource,
  type FactWarning,
} from "../../../src/core/factCheck.ts";
import type { CvDraft } from "../../../src/core/schemas/draft.ts";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
} from "../../../src/core/testing/fixtures.ts";
import { itemAt } from "../../../src/core/testing/samples.ts";

const NOW = new Date("2026-12-19T09:00:00.000Z");

// Jordan's draft: 0 projects, 1 work, 2 volunteer, 3 skills, 4 certificates, 5 languages
const PROJECTS = 0;
const WORK = 1;
const SKILLS = 3;
const LANGUAGES = 5;

function bulletItems(draft: CvDraft, sectionIndex: number) {
  const section = itemAt(draft.sections, sectionIndex);
  if (section.kind === "skills" || section.kind === "languages") {
    throw new Error(`Section ${String(sectionIndex)} has no bullets`);
  }
  return section.items;
}

function skillGroups(draft: CvDraft) {
  const section = itemAt(draft.sections, SKILLS);
  if (section.kind !== "skills") throw new Error("Not the skills section");
  return section.groups;
}

function setBullet(draft: CvDraft, sectionIndex: number, bullet: string) {
  itemAt(bulletItems(draft, sectionIndex)).bullets = [bullet];
}

function check(draft: CvDraft): FactWarning[] {
  return factCheck(draft, fixtureProfile("self-taught-developer"), NOW);
}

function kindsAndPaths(warnings: FactWarning[]) {
  return warnings.map(({ kind, path }) => ({ kind, path }));
}

describe("factCheck", () => {
  test.each(FIXTURE_PERSONAS)(
    "finds nothing in the %s fixture draft",
    (persona) => {
      expect(factCheck(fixtureDraft(persona), fixtureProfile(persona))).toEqual(
        [],
      );
    },
  );

  test("flags an item that isn't in your info", () => {
    const draft = fixtureDraft("self-taught-developer");
    itemAt(bulletItems(draft, WORK)).profileItemId = "work_zz999999";

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "unknown-item",
        path: ["sections", WORK, "items", 0, "profileItemId"],
      },
    ]);
  });

  test("flags an item from another persona's profile", () => {
    const draft = fixtureDraft("self-taught-developer");
    itemAt(bulletItems(draft, PROJECTS), 2).profileItemId = "proj_sc000001";

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "unknown-item",
        path: ["sections", PROJECTS, "items", 2, "profileItemId"],
      },
    ]);
  });

  test("flags a language that isn't in your info", () => {
    const draft = fixtureDraft("self-taught-developer");
    const languages = itemAt(draft.sections, LANGUAGES);
    if (languages.kind !== "languages") throw new Error("Not languages");
    itemAt(languages.items, 1).profileItemId = "lang_zz999999";

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "unknown-item",
        path: ["sections", LANGUAGES, "items", 1, "profileItemId"],
      },
    ]);
  });

  test("flags the same item twice", () => {
    const draft = fixtureDraft("self-taught-developer");
    bulletItems(draft, WORK).push({
      profileItemId: "work_je000001",
      bullets: [],
    });

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "duplicate-item",
        path: ["sections", WORK, "items", 2, "profileItemId"],
      },
    ]);
  });

  test("flags the same skill group in a second skills section", () => {
    const draft = fixtureDraft("self-taught-developer");
    draft.sections.push({
      kind: "skills",
      groups: [{ profileItemId: "skill_je000001", items: [] }],
    });

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "duplicate-item",
        path: ["sections", 6, "groups", 0, "profileItemId"],
      },
    ]);
  });

  test("flags a changed number in a bullet", () => {
    const draft = fixtureDraft("self-taught-developer");
    setBullet(draft, WORK, "Rebuilt the booking widget; it runs on 50 sites");

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "unsupported-number",
        path: ["sections", WORK, "items", 0, "bullets", 0],
      },
    ]);
  });

  test("flags a number from another item of the same profile", () => {
    const draft = fixtureDraft("self-taught-developer");
    setBullet(draft, WORK, "Wrote 45 guides for client teams");

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "unsupported-number",
        path: ["sections", WORK, "items", 0, "bullets", 0],
      },
    ]);
  });

  test("flags a month from the item's dates used as a number", () => {
    const draft = fixtureDraft("self-taught-developer");
    setBullet(draft, WORK, "Led a team of 2 developers");

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "unsupported-number",
        path: ["sections", WORK, "items", 0, "bullets", 0],
      },
    ]);
  });

  test("flags a number that matches only if 3.2 is misread as thousands", () => {
    const draft = fixtureDraft("self-taught-developer");
    setBullet(draft, WORK, "Cut page weight by 32 MB");

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "unsupported-number",
        path: ["sections", WORK, "items", 0, "bullets", 0],
      },
    ]);
  });

  test("flags a made-up number in the headline", () => {
    const draft = fixtureDraft("self-taught-developer");
    draft.headline = "Frontend developer with 10 years of experience";

    expect(kindsAndPaths(check(draft))).toEqual([
      { kind: "unsupported-number", path: ["headline"] },
    ]);
  });

  test("flags a made-up number in the summary", () => {
    const draft = fixtureDraft("self-taught-developer");
    draft.summary = "Maintains an open source tool with 70 contributors.";

    expect(kindsAndPaths(check(draft))).toEqual([
      { kind: "unsupported-number", path: ["summary"] },
    ]);
  });

  test("flags a skill the profile doesn't list", () => {
    const draft = fixtureDraft("self-taught-developer");
    itemAt(skillGroups(draft), 1).items.push("Docker");

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "unknown-skill",
        path: ["sections", SKILLS, "groups", 1, "items", 4],
      },
    ]);
  });

  test("flags a skill from a different group", () => {
    const draft = fixtureDraft("self-taught-developer");
    itemAt(skillGroups(draft), 0).items.push("React");

    expect(kindsAndPaths(check(draft))).toEqual([
      {
        kind: "unknown-skill",
        path: ["sections", SKILLS, "groups", 0, "items", 4],
      },
    ]);
  });

  test("names the number, the item and the skill in its messages", () => {
    const draft = fixtureDraft("self-taught-developer");
    setBullet(draft, WORK, "Shipped 50 sites");
    itemAt(bulletItems(draft, PROJECTS)).profileItemId = "proj_zz999999";
    itemAt(skillGroups(draft), 1).items.push("Docker");
    const warnings = check(draft);
    expect(warnings.map(({ message }) => message)).toEqual([
      "proj_zz999999 isn't in your info",
      "The number 50 doesn't appear in this item in your info",
      `"Docker" isn't in the "Frameworks and tools" skills in your info`,
    ]);
  });

  test("reports each unsupported number once per text", () => {
    const draft = fixtureDraft("self-taught-developer");
    setBullet(draft, WORK, "Shipped 50 sites, then 50 more, for 7 clients");
    const warnings = check(draft);
    expect(warnings.map(({ message }) => message)).toEqual([
      "The number 50 doesn't appear in this item in your info",
      "The number 7 doesn't appear in this item in your info",
    ]);
  });

  test.each([
    ["without a thousands separator", PROJECTS, "Reached 1200 stars"],
    ["with a European thousands separator", PROJECTS, "Reached 1.200 stars"],
    ["with European decimals", WORK, "Cut page weight from 3,2 MB to 1,1 MB"],
    ["with trailing zeros", WORK, "Cut page weight from 3.20 MB to 1.10 MB"],
    ["as a range", PROJECTS, "Triages 20-30 issues a month"],
    ["as the year an item started", WORK, "Since 2023, built sites"],
    ["inside a hyphenated word", WORK, "Works in a 12-person agency"],
  ])("accepts a number %s", (_case, sectionIndex, bullet) => {
    const draft = fixtureDraft("self-taught-developer");
    setBullet(draft, sectionIndex, bullet);

    expect(check(draft)).toEqual([]);
  });

  test("accepts a number the profile spells out in words", () => {
    const draft = fixtureDraft("career-changer");
    itemAt(bulletItems(draft, 0)).bullets = [
      "Reported 95 bugs in the first 6 months",
    ];
    draft.summary =
      "QA engineer who moved into testing after 8 years of teaching.";
    expect(factCheck(draft, fixtureProfile("career-changer"))).toEqual([]);
  });

  test("doesn't let an item's length back a bullet", () => {
    // the job has run for 3 years 10 months
    const draft = fixtureDraft("self-taught-developer");
    setBullet(draft, WORK, "Trained 10 colleagues over 3 years");
    const warnings = check(draft);

    expect(warnings.map(({ message }) => message)).toEqual([
      "The number 10 doesn't appear in this item in your info",
      "The number 3 doesn't appear in this item in your info",
    ]);
  });

  test("doesn't let a number spelled out in one item back another", () => {
    // "first six months" is in the QA job; the teaching job is section 3
    const draft = fixtureDraft("career-changer");
    itemAt(bulletItems(draft, 3)).bullets = [
      "Ran the coding club for 6 months",
    ];
    expect(
      kindsAndPaths(factCheck(draft, fixtureProfile("career-changer"))),
    ).toEqual([
      {
        kind: "unsupported-number",
        path: ["sections", 3, "items", 0, "bullets", 0],
      },
    ]);
  });

  test("accepts a percentage written with a space", () => {
    const draft = fixtureDraft("graduate");
    itemAt(bulletItems(draft, 1)).bullets = ["Graded 78 %, a first-class mark"];
    expect(factCheck(draft, fixtureProfile("graduate"))).toEqual([]);
  });

  test("accepts names with digits and versions from the profile's skills", () => {
    const draft = fixtureDraft("self-taught-developer");
    setBullet(draft, WORK, "Hosted on S3, compiled to ES2023, met WCAG 2.2");

    expect(check(draft)).toEqual([]);
  });

  test("matches skills regardless of case and spacing", () => {
    const draft = fixtureDraft("self-taught-developer");
    itemAt(skillGroups(draft)).items = [" typescript", "JAVASCRIPT"];
    itemAt(skillGroups(draft), 1).items = ["node.JS", "Playwright  "];

    expect(check(draft)).toEqual([]);
  });

  test("returns warnings instead of throwing for a draft with no matching profile", () => {
    const empty = fixtureProfile("career-changer");
    empty.work = [];
    empty.projects = [];
    empty.education = [];
    empty.certificates = [];
    empty.awards = [];
    empty.volunteer = [];
    empty.languages = [];
    empty.skills = [];
    const warnings = factCheck(fixtureDraft("career-changer"), empty);
    expect(warnings.length).toBeGreaterThan(0);
    expect(new Set(warnings.map(({ kind }) => kind))).toEqual(
      new Set(["unknown-item", "unsupported-number"]),
    );
  });
});

describe("numberSources", () => {
  function sources(summary: string, headline?: string): NumberSource[] {
    return numberSources(
      { summary, headline },
      fixtureProfile("career-changer"),
      NOW,
    );
  }

  test("names every item a number may be about", () => {
    // the job says "in the first six months", the course took 6 months
    expect(
      sources("QA engineer with 6 months of professional experience"),
    ).toEqual([
      {
        field: "summary",
        number: "6",
        itemIds: ["work_ms000001", "edu_ms000001"],
        inNotes: false,
      },
    ]);
    expect(sources("Taught 25 pupils").map(({ itemIds }) => itemIds)).toEqual([
      ["work_ms000002"],
    ]);
  });

  test("takes how long an item ran from its dates, by its largest part", () => {
    // the QA job has run for 1 year 8 months, the teaching for 7 years 9 months
    expect(sources("7 years a teacher, 8 in QA")).toMatchObject([
      { number: "7", itemIds: ["work_ms000002"] },
      { number: "8", itemIds: [] },
    ]);
  });

  test("covers the headline and the notes, and says when there's no source", () => {
    const profile = fixtureProfile("career-changer");
    profile.notes = "Open to 32 hours a week";

    expect(
      numberSources(
        { headline: "Tester, 32 hours", summary: "Ran 98,765 tests" },
        profile,
        NOW,
      ),
    ).toEqual([
      { field: "headline", number: "32", itemIds: [], inNotes: true },
      { field: "summary", number: "98,765", itemIds: [], inNotes: false },
    ]);
  });

  test("finds nothing in text without numbers", () => {
    expect(sources("Teaches and tests", "QA engineer")).toEqual([]);
  });
});
