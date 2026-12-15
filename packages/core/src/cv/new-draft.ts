import { newId } from "../id.ts";
import type {
  BulletSectionKind,
  CvDraft,
  DraftSection,
  DraftSectionKind,
} from "../schemas/draft.ts";
import type { CvPreferences } from "../schemas/preferences.ts";
import type { Profile } from "../schemas/profile.ts";

export const DEFAULT_PREFERENCES: CvPreferences = {
  language: "en",
  length: "one-page",
  templateId: "classic",
};

// what a CV says about an item before the user rewrites it
export function startingBullets(
  profile: Profile,
  kind: BulletSectionKind,
  itemId: string,
): string[] {
  const byId = <Item extends { id: string }>(items: Item[]) =>
    items.find(({ id }) => id === itemId);
  switch (kind) {
    case "work":
      return byId(profile.work)?.highlights ?? [];
    case "projects":
      return byId(profile.projects)?.highlights ?? [];
    case "volunteer":
      return byId(profile.volunteer)?.highlights ?? [];
    case "awards": {
      const description = byId(profile.awards)?.description;
      return description === undefined ? [] : [description];
    }
    case "education":
    case "certificates":
      return [];
  }
}

export function sectionItemIds(section: DraftSection): string[] {
  return section.kind === "skills"
    ? section.groups.map(({ profileItemId }) => profileItemId)
    : section.items.map(({ profileItemId }) => profileItemId);
}

// every item of the kind that the other sections of that kind don't show
export function newSection(
  profile: Profile,
  kind: DraftSectionKind,
  others: readonly DraftSection[] = [],
): DraftSection {
  const used = new Set(
    others.filter((section) => section.kind === kind).flatMap(sectionItemIds),
  );
  const unused = <Item extends { id: string }>(items: readonly Item[]) =>
    items.filter(({ id }) => !used.has(id));

  switch (kind) {
    case "skills":
      return {
        kind,
        groups: unused(profile.skills).map(({ id, items }) => ({
          profileItemId: id,
          items,
        })),
      };
    case "languages":
      return {
        kind,
        items: unused(profile.languages).map(({ id }) => ({
          profileItemId: id,
        })),
      };
    default: {
      const items: readonly { id: string }[] = profile[kind];
      return {
        kind,
        items: unused(items).map(({ id }) => ({
          profileItemId: id,
          bullets: startingBullets(profile, kind, id),
        })),
      };
    }
  }
}

export const USUAL_SECTION_ORDER: readonly DraftSectionKind[] = [
  "work",
  "projects",
  "education",
  "skills",
  "languages",
  "certificates",
  "awards",
  "volunteer",
];

export function defaultSections(profile: Profile): DraftSection[] {
  return USUAL_SECTION_ORDER.map((kind) => newSection(profile, kind)).filter(
    (section) => sectionItemIds(section).length > 0,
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
