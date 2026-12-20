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

// a one-sentence text, with a full stop only if the bullets beside it have one
export function asBullet(
  sentence: string,
  others: readonly string[] = [],
): string {
  const text = sentence.trim();
  const keepsStop =
    /[.!?]\s/.test(text) || others.some((bullet) => bullet.endsWith("."));
  return keepsStop ? text : text.replace(/\.$/, "");
}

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
    case "projects": {
      // results mean little until the reader knows what the project is
      const project = byId(profile.projects);
      if (project === undefined) return [];
      const { description, highlights } = project;
      return description.trim() === ""
        ? highlights
        : [asBullet(description, highlights), ...highlights];
    }
    case "volunteer":
      return byId(profile.volunteer)?.highlights ?? [];
    case "awards": {
      const description = byId(profile.awards)?.description;
      return description === undefined ? [] : [asBullet(description)];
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

// projects lead: for a first developer job they say more than work in another field
export const USUAL_SECTION_ORDER: readonly DraftSectionKind[] = [
  "projects",
  "work",
  "education",
  "awards",
  "volunteer",
  "skills",
  "certificates",
  "languages",
];

export function defaultSections(profile: Profile): DraftSection[] {
  return USUAL_SECTION_ORDER.map((kind) => newSection(profile, kind)).filter(
    (section) => sectionItemIds(section).length > 0,
  );
}

// what to call a CV until the person gives it a name: after its role, with a number when
// there's one by that name
export function nameForNewCv(
  targetRole: string,
  taken: readonly string[] = [],
): string {
  const name = targetRole.trim() || "Untitled CV";
  let free = name;
  for (let number = 2; taken.includes(free); number++) {
    free = `${name} ${String(number)}`;
  }
  return free;
}

interface NewDraftOptions {
  name: string;
  preferences?: Pick<CvPreferences, "targetRole" | "jobDescription">;
  now?: Date;
}

// a starting point with everything in it, for the user to cut down
export function newDraft(
  profile: Profile,
  { name, preferences = {}, now = new Date() }: NewDraftOptions,
): CvDraft {
  const timestamp = now.toISOString();
  return {
    id: newId("draft"),
    name,
    preferences: { ...DEFAULT_PREFERENCES, ...preferences },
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

const contentOf = ({ headline, summary, sections }: CvDraft) =>
  JSON.stringify({ headline, summary, sections });

export function hasSameContent(a: CvDraft, b: CvDraft): boolean {
  return contentOf(a) === contentOf(b);
}

// whether a CV still is what a new one starts as, with nothing in it to lose
export function isUntouched(draft: CvDraft, profile: Profile): boolean {
  const { headline: _, summary: __, ...rest } = draft;
  return hasSameContent(draft, { ...rest, sections: defaultSections(profile) });
}

// takes over what the AI wrote; everything else about the CV stays the person's
export function withWrittenContent(draft: CvDraft, written: CvDraft): CvDraft {
  const { headline: _, summary: __, writtenBy: ___, ...rest } = draft;
  const { headline, summary, sections, writtenBy, updatedAt } = written;
  return {
    ...rest,
    ...(headline === undefined ? {} : { headline }),
    ...(summary === undefined ? {} : { summary }),
    ...(writtenBy === undefined ? {} : { writtenBy }),
    sections,
    updatedAt,
  };
}
