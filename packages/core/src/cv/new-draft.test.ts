import { describe, expect, it } from "vitest";
import { factCheck } from "../fact-check.ts";
import { cvDraftSchema } from "../schemas/draft.ts";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
} from "../testing/fixtures.ts";
import { emptyProfile } from "../workspace.ts";
import { withMarks } from "./follow-profile.ts";
import { mergeCv } from "./merge.ts";
import {
  duplicateDraft,
  isUntouched,
  nameForNewCv,
  newDraft,
  newSection,
  sectionItemIds,
  withWrittenContent,
} from "./new-draft.ts";

const NOW = new Date("2026-12-15T12:00:00.000Z");

describe("newDraft", () => {
  it.each(FIXTURE_PERSONAS)(
    "makes a valid draft with every %s item and no fact-check warnings",
    (persona) => {
      const profile = fixtureProfile(persona);

      const draft = newDraft(profile, { name: "Everything", now: NOW });

      expect(cvDraftSchema.safeParse(draft).success).toBe(true);
      expect(factCheck(draft, profile)).toEqual([]);
      const cv = mergeCv(draft, profile);
      const entries = cv.sections.flatMap((section): { id: string }[] =>
        section.kind === "skills"
          ? section.groups
          : section.kind === "languages"
            ? section.languages
            : section.entries,
      );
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

  it("orders the sections the usual way and leaves out empty ones", () => {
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

  it("starts bullets from highlights, after what a project or award is", () => {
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

  it("ends a project's description the way its highlights end", () => {
    const profile = fixtureProfile("graduate");
    const [project] = profile.projects;
    if (!project) throw new Error("no project");
    const firstBullet = (description: string, highlights: string[]) => {
      const draft = newDraft(
        { ...profile, projects: [{ ...project, description, highlights }] },
        { name: "x", now: NOW },
      );
      const section = draft.sections.find(({ kind }) => kind === "projects");
      return section?.kind === "projects" && section.items[0]?.bullets[0];
    };

    expect(firstBullet("A map.", ["Used daily"])).toBe("A map");
    expect(firstBullet("A map.", ["Used daily."])).toBe("A map.");
    expect(firstBullet("A map. For hikers.", ["Used daily"])).toBe(
      "A map. For hikers.",
    );
    expect(firstBullet(" ", ["Used daily"])).toBe("Used daily");
  });

  it("names and stamps the draft, with no headline of its own", () => {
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

  it("takes every item of its kind, with highlights as bullets", () => {
    const section = newSection(profile, "work");

    expect(section).toEqual({
      kind: "work",
      items: profile.work.map(({ id, highlights }) => ({
        profileItemId: id,
        bullets: highlights,
      })),
    });
  });

  it("leaves out what other sections of the same kind show", () => {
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

  it("takes skill groups with all their names", () => {
    const section = newSection(profile, "skills");

    expect(section).toEqual({
      kind: "skills",
      groups: profile.skills.map(({ id, items }) => ({
        profileItemId: id,
        items,
      })),
    });
  });

  it("is empty when the profile has nothing of the kind", () => {
    expect(newSection(emptyProfile(), "languages")).toEqual({
      kind: "languages",
      items: [],
    });
  });
});

describe("duplicateDraft", () => {
  it("copies everything under a new ID, name and time", () => {
    const draft = fixtureDraft("career-changer");

    const copy = duplicateDraft(draft, NOW);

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
  it.each([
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

  it("is true for a new CV, whatever it's called and for", () => {
    const { preferences } = fixtureDraft("graduate");

    expect(isUntouched(withMarks(fresh, profile))).toBe(true);
    expect(
      isUntouched(
        withMarks({ ...fresh, name: "Graduate roles", preferences }, profile),
      ),
    ).toBe(true);
  });

  it("is false once there's something to lose", () => {
    const sections = fresh.sections.slice(1);

    expect(isUntouched(withMarks({ ...fresh, summary: "Hi" }, profile))).toBe(
      false,
    );
    expect(isUntouched(withMarks({ ...fresh, sections }, profile))).toBe(false);
  });
});

describe("withWrittenContent", () => {
  it("takes the content and the time, and drops what wasn't written", () => {
    const draft = {
      ...fixtureDraft("career-changer"),
      hidePhoto: true,
      offeredItems: ["work_ms000001"],
    };
    const { headline: _, ...written } = {
      ...fixtureDraft("graduate"),
      updatedAt: NOW.toISOString(),
    };

    const result = withWrittenContent(draft, written);

    const { headline: __, offeredItems: ___, ...kept } = draft;
    expect(result).toEqual({
      ...kept,
      summary: written.summary,
      sections: written.sections,
      updatedAt: NOW.toISOString(),
    });
  });
});
