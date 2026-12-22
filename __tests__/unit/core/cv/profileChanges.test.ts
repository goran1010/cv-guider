import { describe, expect, test } from "vitest";
import type {
  CvDraft,
  DraftSectionKind,
} from "../../../../src/core/schemas/draft.ts";
import type { Profile } from "../../../../src/core/schemas/profile.ts";
import type { Workspace } from "../../../../src/core/schemas/workspace.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { itemAt } from "../../../../src/core/testing/samples.ts";
import { withCvsInStep } from "../../../../src/core/cv/followProfile.ts";
import { newDraft } from "../../../../src/core/cv/newDraft.ts";
import {
  acceptSuggestion,
  withSuggestion,
} from "../../../../src/core/cv/suggestion.ts";
import {
  decideOnChange,
  profileChanges,
  type ProfileChange,
} from "../../../../src/core/cv/profileChanges.ts";
import {
  idsOf,
  sectionEntries,
  withEntries,
} from "../../../../src/core/cv/sectionEntries.ts";

const graduate = fixtureWorkspace("graduate");
const project = itemAt(graduate.profile.projects);
const skills = itemAt(graduate.profile.skills);
const language = { id: "lang_new00001", language: "Spanish", level: "B2" };

interface Situation {
  draft: CvDraft;
  profile: Profile;
  changes: ProfileChange[];
}

function newCv(): CvDraft {
  return newDraft(graduate.profile, { name: "Mine" });
}

// a copy of the profile, for a test to change after the CV was written
function laterProfile(): Profile {
  return structuredClone(graduate.profile);
}

// the CV as somebody left it, with the profile changed after that
function situation(draft: CvDraft, profile: Profile): Situation {
  const before = withCvsInStep({ ...graduate, drafts: [draft] });
  const after = withCvsInStep({ ...before, profile }, before);
  const current = itemAt(after.drafts);
  return { draft: current, profile, changes: profileChanges(current, profile) };
}

// as the store does after each change
function decide(
  { draft, profile, changes }: Situation,
  decision: "take" | "leave",
): CvDraft {
  const workspace: Workspace = { ...graduate, profile, drafts: [draft] };
  const decided = decideOnChange(draft, itemAt(changes), decision, profile);
  return itemAt(
    withCvsInStep({ ...workspace, drafts: [decided] }, workspace).drafts,
  );
}

function reworded(draft: CvDraft, itemId: string, lines: string[]): CvDraft {
  const sections = draft.sections.map((section) => {
    const entries = sectionEntries(section).map((entry) => {
      if (entry.id !== itemId) return entry;
      return { ...entry, lines };
    });
    return withEntries(section, entries);
  });
  return { ...draft, sections };
}

function withoutSection(draft: CvDraft, left: DraftSectionKind): CvDraft {
  return {
    ...draft,
    sections: draft.sections.filter(({ kind }) => kind !== left),
  };
}

function entryIn({ sections }: CvDraft, itemId: string) {
  return sections.flatMap(sectionEntries).find(({ id }) => id === itemId);
}

function addLanguage(profile: Profile): void {
  profile.languages.push({ ...language, level: "B2" });
}

describe("profileChanges", () => {
  test("has nothing for a CV that follows the profile", () => {
    const profile = laterProfile();
    addLanguage(profile);

    expect(situation(newCv(), profile).changes).toEqual([]);
  });

  test("has nothing when the profile is as it was", () => {
    const draft = reworded(newCv(), project.id, ["Mine"]);

    expect(situation(draft, laterProfile()).changes).toEqual([]);
  });

  test("lists a new item, but none that was left out before", () => {
    const profile = laterProfile();
    addLanguage(profile);

    const { changes } = situation(withoutSection(newCv(), "awards"), profile);

    expect(changes).toEqual([
      { type: "new-item", kind: "languages", id: language.id },
    ]);
  });

  test("waits with a new item until it has a name", () => {
    const profile = laterProfile();
    addLanguage(profile);
    itemAt(profile.languages, profile.languages.length - 1).language = " ";

    const { changes } = situation(withoutSection(newCv(), "awards"), profile);

    expect(changes).toEqual([]);
  });

  test("lists a text the profile has changed since, with both versions", () => {
    const profile = laterProfile();
    itemAt(profile.projects).highlights = ["Used by 900 students"];

    const { changes } = situation(
      reworded(newCv(), project.id, ["Mine"]),
      profile,
    );

    const [change] = changes;
    expect(changes).toHaveLength(1);
    expect(change).toMatchObject({
      type: "other-text",
      kind: "projects",
      id: project.id,
      onCv: ["Mine"],
    });
    if (change?.type !== "other-text") throw new Error("expected a text");
    expect(change.said).toContain("Used by 300 students in a two-week trial");
    expect(change.says).toContain("Used by 900 students");
  });

  test("doesn't mind another order in the profile", () => {
    const profile = laterProfile();
    itemAt(profile.projects).highlights.reverse();

    const { changes } = situation(
      reworded(newCv(), project.id, ["Mine"]),
      profile,
    );

    expect(changes).toEqual([]);
  });

  test("lists new skills of a group somebody picked from", () => {
    const profile = laterProfile();
    itemAt(profile.skills).items = [
      "Zig",
      ...skills.items.slice(1),
      itemAt(skills.items).toUpperCase(),
    ];

    const { changes } = situation(
      reworded(newCv(), skills.id, skills.items.slice(0, 1)),
      profile,
    );

    expect(changes).toEqual([
      { type: "new-skills", kind: "skills", id: skills.id, skills: ["Zig"] },
    ]);
  });
});

describe("a CV the AI has written over", () => {
  const profile = laterProfile();
  addLanguage(profile);
  const before = situation(withoutSection(newCv(), "awards"), profile);
  const { offeredItems: _, ...base } = before.draft;
  const written = {
    ...base,
    sections: reworded(before.draft, project.id, ["The AI's words"]).sections,
  };
  const { drafts } = acceptSuggestion(
    {
      ...graduate,
      profile: before.profile,
      drafts: [withSuggestion(before.draft, written, before.profile)],
    },
    before.draft.id,
  ).workspace;

  test("has nothing to decide on: the AI chose from the whole profile", () => {
    expect(before.changes).toHaveLength(1);
    expect(profileChanges(itemAt(drafts), before.profile)).toEqual([]);
  });

  test("points out what changes in the profile after that", () => {
    const later = structuredClone(before.profile);
    itemAt(later.projects).highlights = ["Used by 900 students"];
    later.languages.push({ ...language, id: "lang_new00002" });

    expect(
      profileChanges(itemAt(drafts), later).map(({ type }) => type),
    ).toEqual(["new-item", "other-text"]);
  });
});

describe("decideOnChange", () => {
  test.each(["take", "leave"] as const)(
    "has no change left to decide on after %s",
    (decision) => {
      const withLanguage = laterProfile();
      addLanguage(withLanguage);
      const withText = laterProfile();
      itemAt(withText.projects).highlights = ["Used by 900 students"];
      const withSkill = laterProfile();
      itemAt(withSkill.skills).items.push("Zig");

      for (const each of [
        situation(withoutSection(newCv(), "awards"), withLanguage),
        situation(reworded(newCv(), project.id, ["Mine"]), withText),
        situation(
          reworded(newCv(), skills.id, skills.items.slice(0, 1)),
          withSkill,
        ),
      ]) {
        expect(each.changes).toHaveLength(1);
        const draft = decide(each, decision);
        expect(profileChanges(draft, each.profile)).toEqual([]);
      }
    },
  );

  test("adds a new item where the profile has it", () => {
    const profile = laterProfile();
    profile.projects.splice(1, 0, {
      ...project,
      id: "proj_new00001",
      name: "Second",
    });

    const draft = decide(
      situation(withoutSection(newCv(), "awards"), profile),
      "take",
    );
    const projects = draft.sections.find(({ kind }) => kind === "projects");

    expect(projects && idsOf(sectionEntries(projects)).slice(0, 2)).toEqual([
      project.id,
      "proj_new00001",
    ]);
  });

  test("adds a section where it usually goes, with only the new item", () => {
    const withLanguage = laterProfile();
    addLanguage(withLanguage);
    const withProject = laterProfile();
    withProject.projects.push({ ...project, id: "proj_new00001" });

    const { sections } = decide(
      situation(withoutSection(newCv(), "languages"), withLanguage),
      "take",
    );
    const projectsBack = decide(
      situation(withoutSection(newCv(), "projects"), withProject),
      "take",
    );

    expect(sections.at(-1)).toEqual({
      kind: "languages",
      items: [{ profileItemId: language.id }],
    });
    expect(projectsBack.sections[0]?.kind).toBe("projects");
  });

  test("leaves a new item out for good", () => {
    const profile = laterProfile();
    addLanguage(profile);

    const draft = decide(
      situation(withoutSection(newCv(), "awards"), profile),
      "leave",
    );

    expect(entryIn(draft, language.id)).toBe(undefined);
    expect(draft.offeredItems).toContain(language.id);
  });

  test("puts the profile's text in, which follows the profile again", () => {
    const profile = laterProfile();
    itemAt(profile.projects).highlights = ["Used by 900 students"];

    const draft = decide(
      situation(reworded(newCv(), project.id, ["Mine"]), profile),
      "take",
    );
    const entry = entryIn(draft, project.id);

    expect(entry?.lines).toContain("Used by 900 students");
    expect(entry?.profileSaid).toBe(undefined);
  });

  test("keeps a text until the profile changes once more", () => {
    const profile = laterProfile();
    itemAt(profile.projects).highlights = ["Used by 900 students"];
    const first = situation(reworded(newCv(), project.id, ["Mine"]), profile);

    const draft = decide(first, "leave");
    const later = structuredClone(first.profile);
    itemAt(later.projects).highlights = ["Used by 1,000 students"];

    expect(entryIn(draft, project.id)?.lines).toEqual(["Mine"]);
    expect(profileChanges(draft, later)).toMatchObject([
      {
        type: "other-text",
        said: expect.arrayContaining(["Used by 900 students"]) as unknown,
      },
    ]);
  });

  test("adds new skills to those that were picked, in the profile's order", () => {
    const profile = laterProfile();
    itemAt(profile.skills).items.unshift("Zig");

    const draft = decide(
      situation(
        reworded(newCv(), skills.id, skills.items.slice(1, 2)),
        profile,
      ),
      "take",
    );

    expect(entryIn(draft, skills.id)?.lines).toEqual([
      "Zig",
      ...skills.items.slice(1, 2),
    ]);
  });
});
