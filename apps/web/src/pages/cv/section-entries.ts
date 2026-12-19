import type { DraftSection, DraftSectionKind, Profile } from "@cv-guider/core";

export interface SectionEntry {
  id: string;
  // its bullets, or the skills it shows
  lines: string[];
}

export function sectionEntries(section: DraftSection): SectionEntry[] {
  switch (section.kind) {
    case "skills":
      return section.groups.map(({ profileItemId, items }) => ({
        id: profileItemId,
        lines: items,
      }));
    case "languages":
      return section.items.map(({ profileItemId }) => ({
        id: profileItemId,
        lines: [],
      }));
    default:
      return section.items.map(({ profileItemId, bullets }) => ({
        id: profileItemId,
        lines: bullets,
      }));
  }
}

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

interface ProfileItem {
  id: string;
  description?: string | undefined;
  notes?: string | undefined;
  highlights?: string[];
  technologies?: string[];
}

// what the profile says about an item beyond its name and dates, in the person's own words
export function profileFacts(
  profile: Profile,
  kind: DraftSectionKind,
  id: string,
): string[] {
  const items: readonly ProfileItem[] = profile[kind];
  const item = items.find((candidate) => candidate.id === id);
  if (item === undefined) return [];
  const { description, notes, highlights = [], technologies = [] } = item;
  return [
    description ?? "",
    notes ?? "",
    ...highlights,
    ...(technologies.length > 0
      ? [`Technologies: ${technologies.join(", ")}`]
      : []),
  ].filter((text) => text.trim() !== "");
}

// whether there's wording the AI could work on
export function isRevisable(section: DraftSection, profile: Profile): boolean {
  if (section.kind === "languages") return false;
  const items: readonly { id: string }[] = profile[section.kind];
  return sectionEntries(section).some(
    ({ id, lines }) =>
      items.some((item) => item.id === id) &&
      (lines.length > 0 || profileFacts(profile, section.kind, id).length > 0),
  );
}
