import { describe, expect, test } from "vitest";
import type { CvDraft } from "../../../../src/core/schemas/draft.ts";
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
  withEntryTexts,
} from "../../../../src/core/cv/sectionEntries.ts";

const graduate = fixtureWorkspace("graduate");
const project = itemAt(graduate.profile.projects);
const skills = itemAt(graduate.profile.skills);

const reworded =
  (itemId: string, lines: string[]) =>
  (draft: CvDraft): CvDraft => ({
    ...draft,
    sections: draft.sections.map((section) =>
      withEntryTexts(section, (entry) =>
        entry.id === itemId ? { ...entry, lines } : entry,
      ),
    ),
  });

// a new CV that somebody changed, with the profile changed after that
function changed(
  changeCv: (draft: CvDraft) => CvDraft,
  changeProfile: (profile: Profile) => void,
): { draft: CvDraft; profile: Profile; changes: ProfileChange[] } {
  const draft = changeCv(newDraft(graduate.profile, { name: "Mine" }));
  const before = withCvsInStep({ ...graduate, drafts: [draft] });
  const profile = structuredClone(before.profile);
  changeProfile(profile);
  const after = withCvsInStep({ ...before, profile }, before);
  const current = itemAt(after.drafts);
  return { draft: current, profile, changes: profileChanges(current, profile) };
}

// as the store does after each change
function decide(
  { draft, profile, changes }: ReturnType<typeof changed>,
  decision: "take" | "leave",
): CvDraft {
  const workspace: Workspace = { ...graduate, profile, drafts: [draft] };
  return itemAt(
    withCvsInStep(
      {
        ...workspace,
        drafts: [decideOnChange(draft, itemAt(changes), decision, profile)],
      },
      workspace,
    ).drafts,
  );
}

const entryIn = ({ sections }: CvDraft, itemId: string) =>
  sections.flatMap(sectionEntries).find(({ id }) => id === itemId);

const language = { id: "lang_new00001", language: "Spanish", level: "B2" };
const addLanguage = (profile: Profile) => {
  profile.languages.push({ ...language, level: "B2" });
};
const withoutAwards = (draft: CvDraft): CvDraft => ({
  ...draft,
  sections: draft.sections.filter(({ kind }) => kind !== "awards"),
});
const withoutLanguages = (draft: CvDraft): CvDraft => ({
  ...draft,
  sections: draft.sections.filter(({ kind }) => kind !== "languages"),
});

describe("profileChanges", () => {
  test("has nothing for a CV that follows the profile", () => {
    expect(changed((draft) => draft, addLanguage).changes).toEqual([]);
  });

  test("has nothing when the profile is as it was", () => {
    const unchanged = changed(reworded(project.id, ["Mine"]), () => undefined);

    expect(unchanged.changes).toEqual([]);
  });

  test("lists a new item, but none that was left out before", () => {
    expect(changed(withoutAwards, addLanguage).changes).toEqual([
      { type: "new-item", kind: "languages", id: language.id },
    ]);
  });

  test("waits with a new item until it has a name", () => {
    const { changes } = changed(withoutAwards, (profile) => {
      addLanguage(profile);
      itemAt(profile.languages, profile.languages.length - 1).language = " ";
    });

    expect(changes).toEqual([]);
  });

  test("lists a text the profile has changed since, with both versions", () => {
    const { changes } = changed(
      reworded(project.id, ["Mine"]),
      ({ projects }) => {
        itemAt(projects).highlights = ["Used by 900 students"];
      },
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
    const { changes } = changed(
      reworded(project.id, ["Mine"]),
      ({ projects }) => {
        itemAt(projects).highlights.reverse();
      },
    );

    expect(changes).toEqual([]);
  });

  test("lists new skills of a group somebody picked from", () => {
    const { changes } = changed(
      reworded(skills.id, skills.items.slice(0, 1)),
      (profile) => {
        itemAt(profile.skills).items = [
          "Zig",
          ...skills.items.slice(1),
          itemAt(skills.items).toUpperCase(),
        ];
      },
    );

    expect(changes).toEqual([
      { type: "new-skills", kind: "skills", id: skills.id, skills: ["Zig"] },
    ]);
  });
});

describe("a CV the AI has written over", () => {
  const before = changed(withoutAwards, addLanguage);
  const { offeredItems: _, ...base } = before.draft;
  const written = {
    ...base,
    sections: reworded(project.id, ["The AI's words"])(before.draft).sections,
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
      for (const situation of [
        changed(withoutAwards, addLanguage),
        changed(reworded(project.id, ["Mine"]), ({ projects }) => {
          itemAt(projects).highlights = ["Used by 900 students"];
        }),
        changed(
          reworded(skills.id, skills.items.slice(0, 1)),
          ({ skills: groups }) => {
            itemAt(groups).items.push("Zig");
          },
        ),
      ]) {
        expect(situation.changes).toHaveLength(1);
        const draft = decide(situation, decision);
        expect(profileChanges(draft, situation.profile)).toEqual([]);
      }
    },
  );

  test("adds a new item where the profile has it", () => {
    const situation = changed(withoutAwards, ({ projects }) => {
      projects.splice(1, 0, {
        ...project,
        id: "proj_new00001",
        name: "Second",
      });
    });

    const projects = decide(situation, "take").sections.find(
      ({ kind }) => kind === "projects",
    );

    expect(projects && idsOf(sectionEntries(projects)).slice(0, 2)).toEqual([
      project.id,
      "proj_new00001",
    ]);
  });

  test("adds a section where it usually goes, with only the new item", () => {
    const { sections } = decide(changed(withoutLanguages, addLanguage), "take");

    expect(sections.at(-1)).toEqual({
      kind: "languages",
      items: [{ profileItemId: language.id }],
    });
    expect(
      decide(
        changed(
          (draft) => ({
            ...draft,
            sections: draft.sections.filter(({ kind }) => kind !== "projects"),
          }),
          ({ projects }) => {
            projects.push({ ...project, id: "proj_new00001" });
          },
        ),
        "take",
      ).sections[0]?.kind,
    ).toBe("projects");
  });

  test("leaves a new item out for good", () => {
    const draft = decide(changed(withoutAwards, addLanguage), "leave");

    expect(entryIn(draft, language.id)).toBe(undefined);
    expect(draft.offeredItems).toContain(language.id);
  });

  test("puts the profile's text in, which follows the profile again", () => {
    const situation = changed(
      reworded(project.id, ["Mine"]),
      ({ projects }) => {
        itemAt(projects).highlights = ["Used by 900 students"];
      },
    );

    const entry = entryIn(decide(situation, "take"), project.id);

    expect(entry?.lines).toContain("Used by 900 students");
    expect(entry?.profileSaid).toBe(undefined);
  });

  test("keeps a text until the profile changes once more", () => {
    const situation = changed(
      reworded(project.id, ["Mine"]),
      ({ projects }) => {
        itemAt(projects).highlights = ["Used by 900 students"];
      },
    );
    const draft = decide(situation, "leave");
    const later = structuredClone(situation.profile);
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
    const situation = changed(
      reworded(skills.id, skills.items.slice(1, 2)),
      (profile) => {
        itemAt(profile.skills).items.unshift("Zig");
      },
    );

    expect(entryIn(decide(situation, "take"), skills.id)?.lines).toEqual([
      "Zig",
      ...skills.items.slice(1, 2),
    ]);
  });
});
