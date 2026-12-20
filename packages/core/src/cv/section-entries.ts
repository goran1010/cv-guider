import type { DraftSection } from "../schemas/draft.ts";

export interface SectionEntry {
  id: string;
  // its bullets, or the skills it shows
  lines: string[];
  // see the draft's schema
  profileSaid?: string[] | undefined;
}

export function sectionEntries(section: DraftSection): SectionEntry[] {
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

export function withEntries(
  section: DraftSection,
  entries: readonly SectionEntry[],
): DraftSection {
  const mark = ({ profileSaid }: SectionEntry) =>
    profileSaid === undefined ? {} : { profileSaid };
  switch (section.kind) {
    case "skills":
      return {
        ...section,
        groups: entries.map((entry) => ({
          profileItemId: entry.id,
          items: entry.lines,
          ...mark(entry),
        })),
      };
    case "languages":
      return {
        ...section,
        items: entries.map(({ id }) => ({ profileItemId: id })),
      };
    default:
      return {
        ...section,
        items: entries.map((entry) => ({
          profileItemId: entry.id,
          bullets: entry.lines,
          ...mark(entry),
        })),
      };
  }
}

export const withEntryTexts = (
  section: DraftSection,
  change: (entry: SectionEntry) => SectionEntry,
) => withEntries(section, sectionEntries(section).map(change));

export const sameTexts = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((text, index) => text === b[index]);

export const idsOf = (entries: readonly SectionEntry[]) =>
  entries.map(({ id }) => id);

export const linesIn = (entries: readonly SectionEntry[], wanted: string) =>
  entries.find(({ id }) => id === wanted)?.lines ?? [];

// the title aside
export function hasSameEntries(a: DraftSection, b: DraftSection): boolean {
  const [first, second] = [sectionEntries(a), sectionEntries(b)];
  return (
    a.kind === b.kind &&
    sameTexts(idsOf(first), idsOf(second)) &&
    first.every(({ id, lines }) => sameTexts(lines, linesIn(second, id)))
  );
}
