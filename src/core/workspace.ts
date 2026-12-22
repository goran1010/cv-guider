import type * as z from "zod";
import { profileItemNames } from "./profileItems.ts";
import type { CvContent, CvDraft, DraftSection } from "./schemas/draft.ts";
import type { Profile } from "./schemas/profile.ts";
import {
  WORKSPACE_SCHEMA_VERSION,
  workspaceSchema,
  type Workspace,
} from "./schemas/workspace.ts";

type WorkspaceIssue = z.core.$ZodIssue;

type ReadWorkspaceResult =
  | { readable: true; workspace: Workspace; issues: WorkspaceIssue[] }
  | { readable: false; issues: WorkspaceIssue[] };

function emptyProfile(): Profile {
  return {
    basics: { name: "", links: [] },
    work: [],
    projects: [],
    education: [],
    certificates: [],
    awards: [],
    volunteer: [],
    languages: [],
    skills: [],
    notes: "",
  };
}

function isEmptyProfile(profile: Profile): boolean {
  return JSON.stringify(profile) === JSON.stringify(emptyProfile());
}

function emptyWorkspace(now = new Date()): Workspace {
  return {
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    profile: emptyProfile(),
    resources: [],
    guidelines: [],
    drafts: [],
    updatedAt: now.toISOString(),
  };
}

const CONTENT_ISSUE_CODES = new Set<WorkspaceIssue["code"]>([
  "custom",
  "invalid_format",
  "too_small",
  "too_big",
]);

// a value the user can fix in a field (blank, half typed, malformed); anything else
// means the data has another shape than the schema's and can't be edited safely
function isContentIssue(issue: WorkspaceIssue): boolean {
  if (issue.code === "invalid_union") {
    return issue.errors.some((branch) => branch.every(isContentIssue));
  }
  return CONTENT_ISSUE_CODES.has(issue.code);
}

// Saved data can be incomplete while it's being edited, so a workspace with only
// content issues is still readable; the issues go back to show next to their fields.
function readWorkspace(value: unknown): ReadWorkspaceResult {
  const result = workspaceSchema.safeParse(value);
  if (result.success) {
    return { readable: true, workspace: result.data, issues: [] };
  }
  const { issues } = result.error;
  if (!issues.every(isContentIssue)) {
    return {
      readable: false,
      issues: issues.filter((issue) => !isContentIssue(issue)),
    };
  }
  // every structural check passed, so the value has the Workspace shape
  return { readable: true, workspace: value as Workspace, issues };
}

function sectionUses(section: DraftSection, itemId: string): boolean {
  const entries = section.kind === "skills" ? section.groups : section.items;
  return entries.some((entry) => entry.profileItemId === itemId);
}

function sectionWithout(section: DraftSection, itemId: string): DraftSection {
  function kept({ profileItemId }: { profileItemId: string }): boolean {
    return profileItemId !== itemId;
  }
  if (section.kind === "skills") {
    return { ...section, groups: section.groups.filter(kept) };
  }
  if (section.kind === "languages") {
    return { ...section, items: section.items.filter(kept) };
  }
  return { ...section, items: section.items.filter(kept) };
}

function draftUses(draft: CvDraft, itemId: string): boolean {
  return (
    draft.sections.some((section) => sectionUses(section, itemId)) ||
    (draft.approach?.missingInfo.some(
      (entry) => entry.profileItemId === itemId,
    ) ??
      false)
  );
}

function sectionsWithout(
  sections: readonly DraftSection[],
  itemId: string,
): DraftSection[] {
  return sections.map((section) => sectionWithout(section, itemId));
}

function contentWithout(content: CvContent, itemId: string): CvContent {
  const next: CvContent = {
    ...content,
    sections: sectionsWithout(content.sections, itemId),
  };
  if (content.offeredItems !== undefined) {
    next.offeredItems = content.offeredItems.filter((id) => id !== itemId);
  }
  return next;
}

function draftWithout(draft: CvDraft, itemId: string, now: Date): CvDraft {
  const next: CvDraft = {
    ...draft,
    sections: sectionsWithout(draft.sections, itemId),
  };
  if (draft.offeredItems !== undefined) {
    next.offeredItems = draft.offeredItems.filter((id) => id !== itemId);
  }
  if (draft.suggestion !== undefined) {
    next.suggestion = contentWithout(draft.suggestion, itemId);
  }
  if (draftUses(draft, itemId)) next.updatedAt = now.toISOString();
  if (draft.approach !== undefined) {
    next.approach = {
      ...draft.approach,
      // the question stays; only its link to the removed item goes
      missingInfo: draft.approach.missingInfo.map((entry) => {
        if (entry.profileItemId !== itemId) return entry;
        const { profileItemId, ...question } = entry;
        return question;
      }),
    };
  }
  return next;
}

function draftsUsingItem(workspace: Workspace, itemId: string): CvDraft[] {
  return workspace.drafts.filter((draft) => draftUses(draft, itemId));
}

// removes a profile item along with every reference to it, so no CV points at
// something that's gone
function removeProfileItem(
  workspace: Workspace,
  itemId: string,
  now = new Date(),
): Workspace {
  function keep<Item extends { id: string }>(items: Item[]): Item[] {
    return items.filter((item) => item.id !== itemId);
  }
  const { profile } = workspace;
  return {
    ...workspace,
    profile: {
      ...profile,
      work: keep(profile.work),
      projects: keep(profile.projects),
      education: keep(profile.education),
      certificates: keep(profile.certificates),
      awards: keep(profile.awards),
      volunteer: keep(profile.volunteer),
      languages: keep(profile.languages),
      skills: keep(profile.skills),
    },
    drafts: workspace.drafts.map((draft) => draftWithout(draft, itemId, now)),
  };
}

// empties the profile, and takes out every reference to what was in it
function clearProfile(workspace: Workspace, now = new Date()): Workspace {
  let without = workspace;
  for (const itemId of profileItemNames(workspace.profile).keys()) {
    without = removeProfileItem(without, itemId, now);
  }
  return { ...without, profile: emptyProfile() };
}

export {
  clearProfile,
  draftsUsingItem,
  emptyProfile,
  emptyWorkspace,
  isEmptyProfile,
  readWorkspace,
  removeProfileItem,
};
export type { ReadWorkspaceResult, WorkspaceIssue };
