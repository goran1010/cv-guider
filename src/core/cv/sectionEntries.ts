import type { BulletDraftSection, DraftSection } from "../schemas/draft.ts";

interface SectionEntry {
  id: string;
  // its bullets, or the skills it shows
  lines: string[];
  // see the draft's schema
  profileSaid?: string[] | undefined;
}

type SkillGroup = Extract<DraftSection, { kind: "skills" }>["groups"][number];
type BulletItem = BulletDraftSection["items"][number];

function sectionEntries(section: DraftSection): SectionEntry[] {
  switch (section.kind) {
    case "skills":
      return section.groups.map(({ profileItemId, items, profileSaid }) => ({
        id: profileItemId,
        lines: items,
        profileSaid,
      }));
    case "languages":
      return section.items.map(({ profileItemId }) => ({
        id: profileItemId,
        lines: [],
      }));
    default:
      return section.items.map(({ profileItemId, bullets, profileSaid }) => ({
        id: profileItemId,
        lines: bullets,
        profileSaid,
      }));
  }
}

function withEntries(
  section: DraftSection,
  entries: readonly SectionEntry[],
): DraftSection {
  switch (section.kind) {
    case "skills": {
      const groups = entries.map((entry) => {
        const group: SkillGroup = {
          profileItemId: entry.id,
          items: entry.lines,
        };
        if (entry.profileSaid !== undefined) {
          group.profileSaid = entry.profileSaid;
        }
        return group;
      });
      return { ...section, groups };
    }
    case "languages":
      return {
        ...section,
        items: entries.map(({ id }) => ({ profileItemId: id })),
      };
    default: {
      const items = entries.map((entry) => {
        const item: BulletItem = {
          profileItemId: entry.id,
          bullets: entry.lines,
        };
        if (entry.profileSaid !== undefined) {
          item.profileSaid = entry.profileSaid;
        }
        return item;
      });
      return { ...section, items };
    }
  }
}

function sameTexts(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((text, index) => text === b[index]);
}

function idsOf(entries: readonly SectionEntry[]): string[] {
  return entries.map(({ id }) => id);
}

function linesIn(entries: readonly SectionEntry[], wanted: string): string[] {
  return entries.find(({ id }) => id === wanted)?.lines ?? [];
}

// the title aside
function hasSameEntries(a: DraftSection, b: DraftSection): boolean {
  const first = sectionEntries(a);
  const second = sectionEntries(b);
  return (
    a.kind === b.kind &&
    sameTexts(idsOf(first), idsOf(second)) &&
    first.every(({ id, lines }) => sameTexts(lines, linesIn(second, id)))
  );
}

export {
  hasSameEntries,
  idsOf,
  linesIn,
  sameTexts,
  sectionEntries,
  withEntries,
};
export type { SectionEntry };
