import { describe, expect, test } from "vitest";
import { factCheck } from "../../../../src/core/factCheck.ts";
import { cvDraftSchema } from "../../../../src/core/schemas/draft.ts";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
} from "../../../../src/core/testing/fixtures.ts";
import { itemAt } from "../../../../src/core/testing/samples.ts";
import { emptyProfile } from "../../../../src/core/workspace.ts";
import { withMarks } from "../../../../src/core/cv/followProfile.ts";
import { mergeCv } from "../../../../src/core/cv/merge.ts";
import {
  duplicateDraft,
  isUntouched,
  nameForNewCv,
  newDraft,
  newSection,
  sectionItemIds,
} from "../../../../src/core/cv/newDraft.ts";

const NOW = new Date("2026-12-15T12:00:00.000Z");

describe("newDraft", () => {
  test.each(FIXTURE_PERSONAS)(
    "makes a valid draft with every %s item and no fact-check warnings",
    (persona) => {
      const profile = fixtureProfile(persona);

      const draft = newDraft(profile, { name: "Everything", now: NOW });

      expect(cvDraftSchema.safeParse(draft).success).toBe(true);
      expect(factCheck(draft, profile)).toEqual([]);
      const cv = mergeCv(draft, profile);
      const entries: { id: string }[] = [];
      for (const section of cv.sections) {
        if (section.kind === "skills") entries.push(...section.groups);
        else if (section.kind === "languages")
          entries.push(...section.languages);
        else entries.push(...section.entries);
      }
      const items = [
        ...profile.work,
        ...profile.projects,
        ...profile.education,
        ...profile.certificates,
        ...profile.awards,
        ...profile.volunteer,
        ...profile.languages,
        ...profile.skills,
      ];
      expect(entries.map(({ id }) => id).sort()).toEqual(
        items.map(({ id }) => id).sort(),
      );
    },
  );

  test("orders the sections the usual way and leaves out empty ones", () => {
    const draft = newDraft(fixtureProfile("graduate"), {
      name: "x",
      now: NOW,
    });

    expect(draft.sections.map(({ kind }) => kind)).toEqual([
      "projects",
      "education",
      "awards",
      "volunteer",
      "skills",
      "certificates",
      "languages",
    ]);
  });

  test("starts bullets from highlights, after what a project or award is", () => {
    const profile = fixtureProfile("graduate");

    const draft = newDraft(profile, { name: "x", now: NOW });

    const projects = draft.sections.find(({ kind }) => kind === "projects");
    const awards = draft.sections.find(({ kind }) => kind === "awards");
    expect(projects?.kind === "projects" && projects.items[0]?.bullets).toEqual(
      [
        "Final-year project: a web app that shows free study rooms on campus in real time",
        "Used by 300 students in a two-week trial",
        "Graded 78%, a first-class mark",
      ],
    );
    expect(awards?.kind === "awards" && awards.items[0]?.bullets).toEqual([
      "For Bus Stop Buddy",
    ]);
  });

  test("ends a project's description the way its highlights end", () => {
    const profile = fixtureProfile("graduate");
    const project = itemAt(profile.projects);
    function firstBullet(
      description: string,
      highlights: string[],
    ): string | undefined {
      const draft = newDraft(
        { ...profile, projects: [{ ...project, description, highlights }] },
        { name: "x", now: NOW },
      );
      const section = draft.sections.find(({ kind }) => kind === "projects");
      if (section?.kind !== "projects") return undefined;
      return section.items[0]?.bullets[0];
    }

    expect(firstBullet("A map.", ["Used daily"])).toBe("A map");
    expect(firstBullet("A map.", ["Used daily."])).toBe("A map.");
    expect(firstBullet("A map. For hikers.", ["Used daily"])).toBe(
      "A map. For hikers.",
    );
    expect(firstBullet(" ", ["Used daily"])).toBe("Used daily");
  });

  test("names and stamps the draft, with no headline of its own", () => {
    const draft = newDraft(emptyProfile(), {
      name: "Frontend roles",
      now: NOW,
    });

    expect(draft).toMatchObject({
      name: "Frontend roles",
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
      preferences: {
        language: "en",
        length: "one-page",
        templateId: "classic",
      },
      sections: [],
    });
    expect(draft).not.toHaveProperty("headline");
    expect(draft.id).toMatch(/^draft_[0-9a-z]{8}$/);
  });
});

describe("newSection", () => {
  const profile = fixtureProfile("self-taught-developer");

  test("takes every item of its kind, with highlights as bullets", () => {
    const section = newSection(profile, "work");

    expect(section).toEqual({
      kind: "work",
      items: profile.work.map(({ id, highlights }) => ({
        profileItemId: id,
        bullets: highlights,
      })),
    });
  });

  test("leaves out what other sections of the same kind show", () => {
    const [first, ...rest] = profile.work;
    const others = [
      newSection(profile, "projects"),
      {
        kind: "work" as const,
        items: rest.map(({ id }) => ({ profileItemId: id, bullets: [] })),
      },
    ];

    const section = newSection(profile, "work", others);

    expect(sectionItemIds(section)).toEqual([first?.id]);
  });

  test("takes skill groups with all their names", () => {
    const section = newSection(profile, "skills");

    expect(section).toEqual({
      kind: "skills",
      groups: profile.skills.map(({ id, items }) => ({
        profileItemId: id,
        items,
      })),
    });
  });

  test("is empty when the profile has nothing of the kind", () => {
    expect(newSection(emptyProfile(), "languages")).toEqual({
      kind: "languages",
      items: [],
    });
  });
});

describe("duplicateDraft", () => {
  test("copies everything but the AI's suggestion, under a new ID, name and time", () => {
    const draft = fixtureDraft("career-changer");

    const copy = duplicateDraft(
      { ...draft, suggestion: { sections: [] } },
      NOW,
    );

    expect(copy).toEqual({
      ...draft,
      id: copy.id,
      name: "QA automation roles (copy)",
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });
    expect(copy.id).not.toBe(draft.id);
    expect(copy.sections).not.toBe(draft.sections);
  });
});

describe("nameForNewCv", () => {
  test.each([
    ["Junior developer", [], "Junior developer"],
    [" ", [], "Untitled CV"],
    ["QA", ["QA"], "QA 2"],
    ["QA", ["QA 2", "QA"], "QA 3"],
    ["", ["Untitled CV"], "Untitled CV 2"],
  ])("calls a CV for %j beside %j %j", (role, taken, name) => {
    expect(nameForNewCv(role, taken)).toBe(name);
  });
});

describe("isUntouched", () => {
  const profile = fixtureProfile("graduate");
  const fresh = newDraft(profile, { name: "New", now: NOW });

  test("is true for a new CV, whatever it's called and for", () => {
    const { preferences } = fixtureDraft("graduate");

    expect(isUntouched(withMarks(fresh, profile))).toBe(true);
    expect(
      isUntouched(
        withMarks({ ...fresh, name: "Graduate roles", preferences }, profile),
      ),
    ).toBe(true);
  });

  test("is false once there's something to lose", () => {
    const sections = fresh.sections.slice(1);

    expect(isUntouched(withMarks({ ...fresh, summary: "Hi" }, profile))).toBe(
      false,
    );
    expect(isUntouched(withMarks({ ...fresh, sections }, profile))).toBe(false);
  });
});
