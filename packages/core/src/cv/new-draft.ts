import { newId } from "../id.ts";
import type { CvDraft, DraftSection } from "../schemas/draft.ts";
import type { CvPreferences } from "../schemas/preferences.ts";
import type { Profile } from "../schemas/profile.ts";

export const DEFAULT_PREFERENCES: CvPreferences = {
  language: "en",
  length: "one-page",
  templateId: "classic",
};

// every kind in the order a CV usually runs
export function defaultSections(profile: Profile): DraftSection[] {
  const sections: DraftSection[] = [
    {
      kind: "work",
      items: profile.work.map(({ id, highlights }) => ({
        profileItemId: id,
        bullets: highlights,
      })),
    },
    {
      kind: "projects",
      items: profile.projects.map(({ id, highlights }) => ({
        profileItemId: id,
        bullets: highlights,
      })),
    },
    {
      kind: "education",
      items: profile.education.map(({ id }) => ({
        profileItemId: id,
        bullets: [],
      })),
    },
    {
      kind: "skills",
      groups: profile.skills.map(({ id, items }) => ({
        profileItemId: id,
        items,
      })),
    },
    {
      kind: "languages",
      items: profile.languages.map(({ id }) => ({ profileItemId: id })),
    },
    {
      kind: "certificates",
      items: profile.certificates.map(({ id }) => ({
        profileItemId: id,
        bullets: [],
      })),
    },
    {
      kind: "awards",
      items: profile.awards.map(({ id, description }) => ({
        profileItemId: id,
        bullets: description === undefined ? [] : [description],
      })),
    },
    {
      kind: "volunteer",
      items: profile.volunteer.map(({ id, highlights }) => ({
        profileItemId: id,
        bullets: highlights,
      })),
    },
  ];
  return sections.filter((section) =>
    section.kind === "skills"
      ? section.groups.length > 0
      : section.items.length > 0,
  );
}

// a starting point with everything in it, for the user to cut down
export function newDraft(
  profile: Profile,
  { name, now = new Date() }: { name: string; now?: Date },
): CvDraft {
  const timestamp = now.toISOString();
  return {
    id: newId("draft"),
    name,
    preferences: DEFAULT_PREFERENCES,
    createdAt: timestamp,
    updatedAt: timestamp,
    sections: defaultSections(profile),
  };
}

export function duplicateDraft(draft: CvDraft, now = new Date()): CvDraft {
  const timestamp = now.toISOString();
  return {
    ...structuredClone(draft),
    id: newId("draft"),
    name: `${draft.name} (copy)`,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}
