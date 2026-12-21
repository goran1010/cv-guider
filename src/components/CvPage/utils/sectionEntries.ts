import {
  sectionEntries,
  type DraftSection,
  type DraftSectionKind,
  type Profile,
} from "../../../core/index.ts";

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
