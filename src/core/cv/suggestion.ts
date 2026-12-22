import type { CvContent, CvDraft } from "../schemas/draft.ts";
import type { Profile } from "../schemas/profile.ts";
import type { Workspace } from "../schemas/workspace.ts";
import { followingProfile, withMarks } from "./followProfile.ts";
import { duplicateDraft, isUntouched, nameForNewCv } from "./newDraft.ts";

function contentOf(draft: CvDraft): CvContent {
  const content: CvContent = { sections: draft.sections };
  if (draft.writtenBy !== undefined) content.writtenBy = draft.writtenBy;
  if (draft.headline !== undefined) content.headline = draft.headline;
  if (draft.summary !== undefined) content.summary = draft.summary;
  if (draft.offeredItems !== undefined) {
    content.offeredItems = draft.offeredItems;
  }
  return content;
}

// Keeps what the AI wrote with the CV for the person to decide on. It's marked with what
// the profile says now, so a change to the profile before the decision isn't missed.
function withSuggestion(
  draft: CvDraft,
  written: CvDraft,
  profile: Profile,
): CvDraft {
  return { ...draft, suggestion: contentOf(withMarks(written, profile)) };
}

function withoutSuggestion(draft: CvDraft): CvDraft {
  const { suggestion: _, ...rest } = draft;
  return rest;
}

// The CV as it would be with the AI's version. What's said about the CV stays the person's.
function suggestedCv(draft: CvDraft, profile: Profile): CvDraft | undefined {
  // the CV's own content all gives way, also what the suggestion doesn't have
  const {
    suggestion,
    writtenBy,
    headline,
    summary,
    sections,
    offeredItems,
    ...aboutTheCv
  } = draft;
  if (suggestion === undefined) return undefined;
  return followingProfile({ ...aboutTheCv, ...suggestion }, profile);
}

interface Accepted {
  workspace: Workspace;
  // what was there, unless all of it is in the profile
  earlier?: CvDraft;
}

// Puts the AI's version on the CV and keeps what was there as a CV of its own.
function acceptSuggestion(
  workspace: Workspace,
  draftId: string,
  now = new Date(),
): Accepted {
  const { drafts, profile } = workspace;
  const at = drafts.findIndex(({ id }) => id === draftId);
  const draft = drafts[at];
  if (draft === undefined) return { workspace };
  const suggested = suggestedCv(draft, profile);
  if (suggested === undefined) return { workspace };
  const next = { ...suggested, updatedAt: now.toISOString() };
  if (isUntouched(draft)) {
    return { workspace: { ...workspace, drafts: drafts.with(at, next) } };
  }
  const earlier = {
    ...duplicateDraft(draft, now),
    name: nameForNewCv(
      `${draft.name} (earlier version)`,
      drafts.map(({ name }) => name),
    ),
  };
  return {
    workspace: { ...workspace, drafts: drafts.toSpliced(at, 1, next, earlier) },
    earlier,
  };
}

export { acceptSuggestion, suggestedCv, withoutSuggestion, withSuggestion };
