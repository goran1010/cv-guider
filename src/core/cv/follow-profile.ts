import type { CvDraft, DraftSection } from "../schemas/draft.ts";
import type { Profile } from "../schemas/profile.ts";
import type { Workspace } from "../schemas/workspace.ts";
import { profileItemNames } from "../profile-items.ts";
import { defaultSections, profileText } from "./new-draft.ts";
import {
  hasSameEntries,
  sameTexts,
  withEntryTexts,
} from "./section-entries.ts";

// How a CV's texts relate to the profile is marked in the CV: an entry somebody wrote has
// "profileSaid", and a CV whose sections somebody changed has "offeredItems". What has no
// mark is the profile's, so it follows the profile and there's nothing in it to lose.

const hasSameSections = (
  a: readonly DraftSection[],
  b: readonly DraftSection[],
) =>
  a.length === b.length &&
  a.every((section, index) => {
    const other = b[index];
    return (
      other !== undefined &&
      section.title === other.title &&
      hasSameEntries(section, other)
    );
  });

// Marks what differs from the profile, whoever wrote it, and takes the mark off what's the
// same again.
export function withMarks(draft: CvDraft, profile: Profile): CvDraft {
  const { offeredItems, ...rest } = draft;
  const sections = draft.sections.map((section) =>
    withEntryTexts(section, ({ id, lines, profileSaid }) => {
      const says = profileText(profile, section.kind, id);
      if (says === undefined) return { id, lines, profileSaid };
      return sameTexts(lines, says)
        ? { id, lines }
        : { id, lines, profileSaid: profileSaid ?? says };
    }),
  );
  return hasSameSections(sections, defaultSections(profile))
    ? { ...rest, sections }
    : {
        ...rest,
        sections,
        offeredItems: offeredItems ?? [...profileItemNames(profile).keys()],
      };
}

// for drafts with their marks: without them, somebody's own text would be taken for the
// profile's
export function followingProfile(draft: CvDraft, profile: Profile): CvDraft {
  return {
    ...draft,
    sections:
      draft.offeredItems === undefined
        ? defaultSections(profile)
        : draft.sections.map((section) =>
            withEntryTexts(section, (entry) =>
              entry.profileSaid === undefined
                ? {
                    ...entry,
                    lines:
                      profileText(profile, section.kind, entry.id) ??
                      entry.lines,
                  }
                : entry,
            ),
          ),
  };
}

// Keeps the CVs in step with the profile after a change from "before", which is either to
// the profile or to the CVs' texts. Without "before", as with saved data, nobody knows what
// the profile said when a text was written, so every text stays as it is.
export function withCvsInStep(
  workspace: Workspace,
  before?: Workspace,
): Workspace {
  const { profile } = workspace;
  const hasNewProfile = before !== undefined && before.profile !== profile;
  const inStep = new Set(hasNewProfile ? [] : before?.drafts);
  return {
    ...workspace,
    drafts: workspace.drafts.map((draft) =>
      inStep.has(draft)
        ? draft
        : withMarks(
            hasNewProfile ? followingProfile(draft, profile) : draft,
            profile,
          ),
    ),
  };
}
