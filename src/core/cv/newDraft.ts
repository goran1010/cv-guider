import { newId } from "../id.ts";
import type {
  BulletSectionKind,
  CvDraft,
  DraftSection,
  DraftSectionKind,
} from "../schemas/draft.ts";
import type { CvPreferences } from "../schemas/preferences.ts";
import type { Profile } from "../schemas/profile.ts";

const DEFAULT_PREFERENCES: CvPreferences = {
  language: "en",
  length: "one-page",
  templateId: "classic",
};

// a one-sentence text, with a full stop only if the bullets beside it have one
function asBullet(sentence: string, others: readonly string[] = []): string {
  const text = sentence.trim();
  const keepsStop =
    /[.!?]\s/.test(text) || others.some((bullet) => bullet.endsWith("."));
  return keepsStop ? text : text.replace(/\.$/, "");
}

function filled(texts: readonly string[]): string[] {
  return texts.filter((text) => text.trim() !== "");
}

function startingBullets(
  profile: Profile,
  kind: BulletSectionKind,
  itemId: string,
): string[] {
  function byId<Item extends { id: string }>(items: Item[]): Item | undefined {
    return items.find(({ id }) => id === itemId);
  }

  switch (kind) {
    case "work":
      return byId(profile.work)?.highlights ?? [];
    case "projects": {
      // results mean little until the reader knows what the project is
      const project = byId(profile.projects);
      if (project === undefined) return [];
      const { description, highlights } = project;
      if (description.trim() === "") return highlights;
      return [asBullet(description, highlights), ...highlights];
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
function profileText(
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

function sectionItemIds(section: DraftSection): string[] {
  if (section.kind === "skills") {
    return section.groups.map(({ profileItemId }) => profileItemId);
  }
  return section.items.map(({ profileItemId }) => profileItemId);
}

// every item of the kind that the other sections of that kind don't show
function newSection(
  profile: Profile,
  kind: DraftSectionKind,
  others: readonly DraftSection[] = [],
): DraftSection {
  const used = new Set(
    others.filter((section) => section.kind === kind).flatMap(sectionItemIds),
  );
  const items: readonly { id: string }[] = profile[kind];
  const unused = items.filter(({ id }) => !used.has(id));
  function text(id: string): string[] {
    return profileText(profile, kind, id) ?? [];
  }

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
const USUAL_SECTION_ORDER: readonly DraftSectionKind[] = [
  "projects",
  "work",
  "education",
  "awards",
  "volunteer",
  "skills",
  "certificates",
  "languages",
];

function defaultSections(profile: Profile): DraftSection[] {
  return USUAL_SECTION_ORDER.map((kind) => newSection(profile, kind)).filter(
    (section) => sectionItemIds(section).length > 0,
  );
}

// what to call a CV until the person gives it a name: after its role, with a number when
// there's one by that name
function nameForNewCv(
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
function newDraft(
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

function duplicateDraft(draft: CvDraft, now = new Date()): CvDraft {
  const timestamp = now.toISOString();
  const { suggestion: _, ...own } = draft;
  return {
    ...structuredClone(own),
    id: newId("draft"),
    name: `${draft.name} (copy)`,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

// whether there's nothing in a CV to lose: all it has is in the profile
function isUntouched({ headline, summary, offeredItems }: CvDraft): boolean {
  return (
    headline === undefined &&
    summary === undefined &&
    offeredItems === undefined
  );
}

export {
  asBullet,
  DEFAULT_PREFERENCES,
  defaultSections,
  duplicateDraft,
  isUntouched,
  nameForNewCv,
  newDraft,
  newSection,
  profileText,
  sectionItemIds,
  USUAL_SECTION_ORDER,
};
