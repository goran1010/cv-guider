import { describe, expect, test } from "vitest";
import type { CvDraft } from "../../../../src/core/schemas/draft.ts";
import type { Profile } from "../../../../src/core/schemas/profile.ts";
import {
  workspaceSchema,
  type Workspace,
} from "../../../../src/core/schemas/workspace.ts";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
  fixtureWorkspace,
} from "../../../../src/core/testing/fixtures.ts";
import { itemAt } from "../../../../src/core/testing/samples.ts";
import { removeProfileItem } from "../../../../src/core/workspace.ts";
import {
  withCvsInStep,
  withMarks,
} from "../../../../src/core/cv/followProfile.ts";
import {
  defaultSections,
  isUntouched,
  newDraft,
} from "../../../../src/core/cv/newDraft.ts";
import {
  sectionEntries,
  withEntries,
} from "../../../../src/core/cv/sectionEntries.ts";

const profile = fixtureProfile("graduate");
const firstProject = itemAt(profile.projects);
const otherProject = itemAt(profile.projects, 1);
const firstSkills = itemAt(profile.skills);

function newCv(): CvDraft {
  return newDraft(profile, { name: "New" });
}

function workspaceWith(...drafts: CvDraft[]): Workspace {
  return withCvsInStep({ ...fixtureWorkspace("graduate"), drafts });
}

// a copy of the profile, for a test to change
function profileOf(workspace: Workspace): Profile {
  return structuredClone(workspace.profile);
}

function withProfile(before: Workspace, changed: Profile): Workspace {
  return withCvsInStep({ ...before, profile: changed }, before);
}

// for a workspace with one CV
function withCv(before: Workspace, draft: CvDraft): Workspace {
  return withCvsInStep({ ...before, drafts: [draft] }, before);
}

function withText(draft: CvDraft, itemId: string, lines: string[]): CvDraft {
  const sections = draft.sections.map((section) => {
    const entries = sectionEntries(section).map((entry) => {
      if (entry.id !== itemId) return entry;
      return { ...entry, lines };
    });
    return withEntries(section, entries);
  });
  return { ...draft, sections };
}

function cvIn({ drafts }: Workspace): CvDraft {
  return itemAt(drafts);
}

function entryIn(workspace: Workspace, itemId: string) {
  return cvIn(workspace)
    .sections.flatMap(sectionEntries)
    .find(({ id }) => id === itemId);
}

function reword(changed: Profile): void {
  itemAt(changed.projects).highlights = ["Used by 900 students"];
}

function addLanguage(changed: Profile): void {
  changed.languages.push({
    id: "lang_new00001",
    language: "Spanish",
    level: "B2",
  });
}

describe("marks", () => {
  test("a CV that's new has none", () => {
    const draft = newCv();

    expect(withMarks(draft, profile)).toEqual(draft);
  });

  test("say what the profile said when somebody changed a text", () => {
    const before = workspaceWith(newCv());
    const said = entryIn(before, firstProject.id)?.lines;

    const workspace = withCv(
      before,
      withText(cvIn(before), firstProject.id, ["Mine"]),
    );

    expect(entryIn(workspace, firstProject.id)).toEqual({
      id: firstProject.id,
      lines: ["Mine"],
      profileSaid: said,
    });
    expect(entryIn(workspace, otherProject.id)?.profileSaid).toBe(undefined);
    expect(cvIn(workspace).offeredItems).toContain(firstProject.id);
  });

  test("go away when the text is the profile's again", () => {
    const before = workspaceWith(newCv());
    const said = entryIn(before, firstProject.id)?.lines ?? [];

    const changed = withCv(
      before,
      withText(cvIn(before), firstProject.id, ["Mine"]),
    );
    const workspace = withCv(
      changed,
      withText(cvIn(changed), firstProject.id, said),
    );

    expect(cvIn(workspace)).toEqual(cvIn(before));
  });

  test("list the profile's items after a section left out", () => {
    const before = workspaceWith(newCv());
    const draft = cvIn(before);

    const workspace = withCv(before, {
      ...draft,
      sections: draft.sections.slice(1),
    });

    expect(cvIn(workspace).offeredItems).toHaveLength(
      defaultSections(profile).flatMap(sectionEntries).length,
    );
  });

  test("list the profile's items after another order", () => {
    const before = workspaceWith(newCv());
    const draft = cvIn(before);

    const workspace = withCv(before, {
      ...draft,
      sections: draft.sections.toReversed(),
    });

    expect(cvIn(workspace).offeredItems).toHaveLength(
      defaultSections(profile).flatMap(sectionEntries).length,
    );
  });

  test("list the profile's items after a title", () => {
    const before = workspaceWith(newCv());
    const draft = cvIn(before);
    const sections = draft.sections.map((section) => ({
      ...section,
      title: "Mine",
    }));

    const workspace = withCv(before, { ...draft, sections });

    expect(cvIn(workspace).offeredItems).toHaveLength(
      defaultSections(profile).flatMap(sectionEntries).length,
    );
  });
});

describe("saved data from before there were marks", () => {
  test.each(FIXTURE_PERSONAS)("keeps every text of %s", (persona) => {
    const draft = fixtureDraft(persona);
    const { offeredItems, ...marked } = withMarks(
      draft,
      fixtureProfile(persona),
    );

    const unmarked = marked.sections.map((section) => {
      const entries = sectionEntries(section).map(({ id, lines }) => ({
        id,
        lines,
      }));
      return withEntries(section, entries);
    });
    expect({ ...marked, sections: unmarked }).toEqual(draft);
    expect(offeredItems).toBeDefined();
  });

  test("counts what the profile says as the profile's, and nothing else", () => {
    const before = workspaceWith(withText(newCv(), firstProject.id, ["Mine"]));
    const changed = profileOf(before);
    reword(changed);
    itemAt(changed.projects, 1).description = "Says when the bus comes";

    const workspace = withProfile(before, changed);

    expect(entryIn(workspace, firstProject.id)?.lines).toEqual(["Mine"]);
    expect(entryIn(workspace, otherProject.id)?.lines[0]).toBe(
      "Says when the bus comes",
    );
  });

  test("is read the same a second time", () => {
    const once = fixtureWorkspace("graduate");

    expect(withCvsInStep(once)).toEqual(once);
    expect(workspaceSchema.safeParse(once).success).toBe(true);
  });
});

describe("after a change to the profile", () => {
  test("an untouched CV has all of it", () => {
    const before = workspaceWith(newCv());
    const changed = profileOf(before);
    reword(changed);
    addLanguage(changed);
    changed.projects.reverse();

    const workspace = withProfile(before, changed);

    expect(cvIn(workspace).sections).toEqual(
      defaultSections(workspace.profile),
    );
    expect(entryIn(workspace, "lang_new00001")).toBeDefined();
    expect(isUntouched(cvIn(workspace))).toBe(true);
  });

  test("a CV with only a summary of its own has all of it too", () => {
    const summary = "Builds for everyday problems.";

    const before = workspaceWith({ ...newCv(), summary });
    const changed = profileOf(before);
    addLanguage(changed);

    const workspace = withProfile(before, changed);

    expect(cvIn(workspace).summary).toBe(summary);
    expect(entryIn(workspace, "lang_new00001")).toBeDefined();
  });

  test("a text somebody changed stays, and so does what they left out", () => {
    const start = workspaceWith(newCv());
    const draft = cvIn(start);
    const withoutAwards = {
      ...draft,
      sections: draft.sections.filter(({ kind }) => kind !== "awards"),
    };
    const before = withCv(
      start,
      withText(withoutAwards, firstProject.id, ["Mine"]),
    );
    const changed = profileOf(before);
    reword(changed);
    addLanguage(changed);
    itemAt(changed.skills).items.push("Zig");

    const workspace = withProfile(before, changed);

    expect(entryIn(workspace, firstProject.id)).toEqual(
      entryIn(before, firstProject.id),
    );
    expect(entryIn(workspace, firstSkills.id)?.lines).toContain("Zig");
    expect(entryIn(workspace, "lang_new00001")).toBe(undefined);
    expect(cvIn(workspace).sections.some(({ kind }) => kind === "awards")).toBe(
      false,
    );
    expect(cvIn(workspace).offeredItems).not.toContain("lang_new00001");
  });

  test("doesn't count as an edit of the CV", () => {
    const before = workspaceWith({
      ...newCv(),
      updatedAt: "2026-12-01T00:00:00.000Z",
    });

    const changed = profileOf(before);
    reword(changed);

    expect(cvIn(withProfile(before, changed)).updatedAt).toBe(
      cvIn(before).updatedAt,
    );
  });

  test("leaves out lines that are still empty", () => {
    const before = workspaceWith(newCv());
    const changed = profileOf(before);
    itemAt(changed.projects).highlights = ["", "Used daily", " "];
    itemAt(changed.skills).items = ["Python", ""];

    const workspace = withProfile(before, changed);

    expect(entryIn(workspace, firstProject.id)?.lines.slice(1)).toEqual([
      "Used daily",
    ]);
    expect(entryIn(workspace, firstSkills.id)?.lines).toEqual(["Python"]);
  });

  test("a removed item goes, and the rest of an untouched CV stays untouched", () => {
    const before = workspaceWith(newCv(), fixtureDraft("graduate"));

    const workspace = withCvsInStep(
      removeProfileItem(before, firstProject.id),
      before,
    );

    expect(JSON.stringify(workspace.drafts)).not.toContain(firstProject.id);
    expect(isUntouched(cvIn(workspace))).toBe(true);
    expect(itemAt(workspace.drafts, 1).offeredItems).toBeDefined();
  });
});

describe("after a change elsewhere", () => {
  test("the CVs that didn't change are the same objects", () => {
    const before = workspaceWith(newCv());

    const workspace = withCvsInStep({ ...before, guidelines: [] }, before);

    expect(cvIn(workspace)).toBe(cvIn(before));
  });
});
