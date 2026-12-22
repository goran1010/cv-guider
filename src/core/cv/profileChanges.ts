import { normalizeSkill } from "../factCheck.ts";
import { profileItemNames } from "../profileItems.ts";
import type {
  BulletSectionKind,
  CvDraft,
  DraftSection,
  DraftSectionKind,
} from "../schemas/draft.ts";
import type { Profile } from "../schemas/profile.ts";
import {
  newSection,
  profileText,
  sectionItemIds,
  USUAL_SECTION_ORDER,
} from "./newDraft.ts";
import { sectionEntries, withEntries } from "./sectionEntries.ts";

// What the profile says by now that a CV doesn't follow by itself, for the person to
// decide on.
type ProfileChange =
  | { type: "new-item"; kind: DraftSectionKind; id: string }
  | { type: "new-skills"; kind: "skills"; id: string; skills: string[] }
  | {
      type: "other-text";
      kind: BulletSectionKind;
      id: string;
      onCv: string[];
      // the profile, when the CV's text was written and now
      said: string[];
      says: string[];
    };

function without(
  texts: readonly string[],
  others: readonly string[],
): string[] {
  return texts.filter((text) => !others.includes(text));
}

function changesInSection(
  section: DraftSection,
  profile: Profile,
): ProfileChange[] {
  const { kind } = section;
  if (kind === "languages") return [];
  const changes: ProfileChange[] = [];
  for (const { id, lines, profileSaid: said } of sectionEntries(section)) {
    const says = profileText(profile, kind, id);
    if (said === undefined || says === undefined) continue;
    if (kind === "skills") {
      const known = new Set([...said, ...lines].map(normalizeSkill));
      const skills = says.filter((skill) => !known.has(normalizeSkill(skill)));
      if (skills.length > 0) {
        changes.push({ type: "new-skills", kind, id, skills });
      }
    } else if (without(says, said).length + without(said, says).length > 0) {
      changes.push({ type: "other-text", kind, id, onCv: lines, said, says });
    }
  }
  return changes;
}

function profileChanges(
  { sections, offeredItems }: CvDraft,
  profile: Profile,
): ProfileChange[] {
  if (offeredItems === undefined) return [];
  const known = new Set([...offeredItems, ...sections.flatMap(sectionItemIds)]);
  const names = profileItemNames(profile);
  const changes: ProfileChange[] = [];
  for (const kind of USUAL_SECTION_ORDER) {
    const items: readonly { id: string }[] = profile[kind];
    for (const { id } of items) {
      if (!known.has(id) && names.get(id)?.trim() !== "") {
        changes.push({ type: "new-item", kind, id });
      }
    }
  }
  for (const section of sections) {
    changes.push(...changesInSection(section, profile));
  }
  return changes;
}

// where a newcomer goes in a list that follows the order of "usual" more or less
function placeFor(
  list: readonly string[],
  usual: readonly string[],
  newcomer: string,
): number {
  const before = usual.slice(0, usual.indexOf(newcomer));
  return list.findLastIndex((value) => before.includes(value)) + 1;
}

function withItem(
  sections: readonly DraftSection[],
  { kind, id }: Extract<ProfileChange, { type: "new-item" }>,
  profile: Profile,
): DraftSection[] {
  const all = newSection(profile, kind);
  const added = sectionEntries(all).filter((candidate) => candidate.id === id);
  const at = sections.findIndex((section) => section.kind === kind);
  const section = sections[at];
  if (section === undefined) {
    const kinds = sections.map((other) => other.kind);
    const place = placeFor(kinds, USUAL_SECTION_ORDER, kind);
    return sections.toSpliced(place, 0, withEntries(all, added));
  }
  const place = placeFor(sectionItemIds(section), sectionItemIds(all), id);
  return sections.with(
    at,
    withEntries(section, sectionEntries(section).toSpliced(place, 0, ...added)),
  );
}

// what an entry shows once its change is taken: what the profile says, or for skills the
// ones it showed and the new ones, in the profile's order
function takenLines(
  change: Exclude<ProfileChange, { type: "new-item" }>,
  says: string[],
  lines: readonly string[],
): string[] {
  if (change.type === "other-text") return says;
  const shown = new Set([...lines, ...change.skills].map(normalizeSkill));
  return says.filter((skill) => shown.has(normalizeSkill(skill)));
}

// A decision on a change: to take it over into the CV, or to leave the CV as it is. Either
// way it's decided, until the profile changes again.
function decideOnChange(
  draft: CvDraft,
  change: ProfileChange,
  decision: "take" | "leave",
  profile: Profile,
): CvDraft {
  const isTaken = decision === "take";
  if (change.type === "new-item") {
    const offeredBefore = draft.offeredItems ?? [];
    const offeredItems = [...offeredBefore, change.id];
    const sections = isTaken
      ? withItem(draft.sections, change, profile)
      : draft.sections;
    return { ...draft, offeredItems, sections };
  }

  const says = profileText(profile, change.kind, change.id) ?? [];
  const sections = draft.sections.map((section) => {
    const entries = sectionEntries(section).map((entry) => {
      if (entry.id !== change.id) return entry;
      const lines = isTaken
        ? takenLines(change, says, entry.lines)
        : entry.lines;
      return { ...entry, lines, profileSaid: says };
    });
    return withEntries(section, entries);
  });
  return { ...draft, sections };
}

export { decideOnChange, profileChanges };
export type { ProfileChange };
