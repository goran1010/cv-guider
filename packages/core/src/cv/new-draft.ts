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

const filled = (texts: readonly string[]) =>
  texts.filter((text) => text.trim() !== "");

function startingBullets(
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

// What a CV says about an item until somebody rewrites it, or undefined when the profile
// doesn't have the item.
export function profileText(
  profile: Profile,
  kind: DraftSectionKind,
  itemId: string,
): string[] | undefined {
  const items: readonly { id: string }[] = profile[kind];
  if (!items.some(({ id }) => id === itemId)) return undefined;
  switch (kind) {
    case "skills":
      return filled(
        profile.skills.find(({ id }) => id === itemId)?.items ?? [],
      );
    case "languages":
      return [];
    default:
      return filled(startingBullets(profile, kind, itemId));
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
  const items: readonly { id: string }[] = profile[kind];
  const unused = items.filter(({ id }) => !used.has(id));
  const text = (id: string) => profileText(profile, kind, id) ?? [];

  switch (kind) {
    case "skills":
      return {
        kind,
        groups: unused.map(({ id }) => ({
          profileItemId: id,
          items: text(id),
        })),
      };
    case "languages":
      return { kind, items: unused.map(({ id }) => ({ profileItemId: id })) };
    default:
      return {
        kind,
        items: unused.map(({ id }) => ({
          profileItemId: id,
          bullets: text(id),
        })),
      };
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

// whether there's nothing in a CV to lose: all it has is in the profile
export function isUntouched({
  headline,
  summary,
  offeredItems,
}: CvDraft): boolean {
  return (
    headline === undefined &&
    summary === undefined &&
    offeredItems === undefined
  );
}

// takes over what the AI wrote; everything else about the CV stays the person's
export function withWrittenContent(draft: CvDraft, written: CvDraft): CvDraft {
  const {
    headline: _,
    summary: __,
    writtenBy: ___,
    // the AI chose from the whole profile
    offeredItems: ____,
    ...rest
  } = draft;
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
