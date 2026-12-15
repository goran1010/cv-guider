import { describe, expect, it } from "vitest";
import { factCheck } from "../fact-check.ts";
import { cvDraftSchema } from "../schemas/draft.ts";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
} from "../testing/fixtures.ts";
import { emptyProfile } from "../workspace.ts";
import { mergeCv } from "./merge.ts";
import {
  duplicateDraft,
  newDraft,
  newSection,
  sectionItemIds,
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
      "skills",
      "languages",
      "certificates",
      "awards",
      "volunteer",
    ]);
  });

  it("starts bullets from highlights and an award's description", () => {
    const profile = fixtureProfile("graduate");

    const draft = newDraft(profile, { name: "x", now: NOW });

    const projects = draft.sections.find(({ kind }) => kind === "projects");
    const awards = draft.sections.find(({ kind }) => kind === "awards");
    expect(projects?.kind === "projects" && projects.items[0]?.bullets).toEqual(
      profile.projects[0]?.highlights,
    );
    expect(awards?.kind === "awards" && awards.items[0]?.bullets).toEqual([
      "For Bus Stop Buddy.",
    ]);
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
