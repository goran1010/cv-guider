import type { CvDraft, DraftSection } from "../schemas/draft.ts";
import type { Profile } from "../schemas/profile.ts";
import type { Workspace } from "../schemas/workspace.ts";
import { profileItemNames } from "../profileItems.ts";
import { defaultSections, profileText } from "./newDraft.ts";
import {
  hasSameEntries,
  sameTexts,
  sectionEntries,
  withEntries,
} from "./sectionEntries.ts";

// How a CV's texts relate to the profile is marked in the CV: an entry somebody wrote has
// "profileSaid", and a CV whose sections somebody changed has "offeredItems". What has no
// mark is the profile's, so it follows the profile and there's nothing in it to lose.

function hasSameSections(
  a: readonly DraftSection[],
  b: readonly DraftSection[],
): boolean {
  if (a.length !== b.length) return false;
  return a.every((section, index) => {
    const other = b[index];
    return (
      other !== undefined &&
      section.title === other.title &&
      hasSameEntries(section, other)
    );
  });
}

// Marks what differs from the profile, whoever wrote it, and takes the mark off what's the
// same again.
function withMarks(draft: CvDraft, profile: Profile): CvDraft {
  const { offeredItems, ...rest } = draft;
  const sections = draft.sections.map((section) => {
    const entries = sectionEntries(section).map((entry) => {
      const says = profileText(profile, section.kind, entry.id);
      if (says === undefined) return entry;
      if (sameTexts(entry.lines, says)) {
        return { id: entry.id, lines: entry.lines };
      }
      return { ...entry, profileSaid: entry.profileSaid ?? says };
    });
    return withEntries(section, entries);
  });
  if (hasSameSections(sections, defaultSections(profile))) {
    return { ...rest, sections };
  }
  return {
    ...rest,
    sections,
    offeredItems: offeredItems ?? [...profileItemNames(profile).keys()],
  };
}

// for drafts with their marks: without them, somebody's own text would be taken for the
// profile's
function followingProfile(draft: CvDraft, profile: Profile): CvDraft {
  if (draft.offeredItems === undefined) {
    return { ...draft, sections: defaultSections(profile) };
  }
  const sections = draft.sections.map((section) => {
    const entries = sectionEntries(section).map((entry) => {
      if (entry.profileSaid !== undefined) return entry;
      const says = profileText(profile, section.kind, entry.id);
      return { ...entry, lines: says ?? entry.lines };
    });
    return withEntries(section, entries);
  });
  return { ...draft, sections };
}

// Keeps the CVs in step with the profile after a change from "before", which is either to
// the profile or to the CVs' texts. Without "before", as with saved data, nobody knows what
// the profile said when a text was written, so every text stays as it is.
function withCvsInStep(workspace: Workspace, before?: Workspace): Workspace {
  const { profile } = workspace;
  const hasNewProfile = before !== undefined && before.profile !== profile;
  // a draft that's still the same object is in step already
  const inStep = new Set<CvDraft>();
  if (before !== undefined && !hasNewProfile) {
    for (const draft of before.drafts) inStep.add(draft);
  }
  const drafts = workspace.drafts.map((draft) => {
    if (inStep.has(draft)) return draft;
    if (hasNewProfile) {
      return withMarks(followingProfile(draft, profile), profile);
    }
    return withMarks(draft, profile);
  });
  return { ...workspace, drafts };
}

export { followingProfile, withCvsInStep, withMarks };
