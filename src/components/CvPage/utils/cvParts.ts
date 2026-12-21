import {
  cvLabels,
  type CvDraft,
  type DraftSection,
  type Profile,
} from "../../../core/index.ts";
import { isRevisable } from "./sectionEntries.ts";

export const INTRO_PART = { id: "intro", title: "Headline and summary" };

export function sectionTitle(
  section: DraftSection,
  { preferences }: CvDraft,
): string {
  return section.title ?? cvLabels(preferences.language).sections[section.kind];
}

// stable while sections of other kinds move around it
export function sectionId(
  sections: readonly DraftSection[],
  index: number,
): string {
  const kind = sections[index]?.kind ?? "";
  const nth = sections
    .slice(0, index)
    .filter((section) => section.kind === kind).length;
  return `${kind}-${String(nth)}`;
}

export interface SectionPart {
  id: string;
  title: string;
  section: DraftSection;
  index: number;
}

// the sections with wording the AI could work on
export function revisableSections(
  draft: CvDraft,
  profile: Profile,
): SectionPart[] {
  const { sections } = draft;
  return sections.flatMap((section, index) =>
    isRevisable(section, profile)
      ? [
          {
            id: sectionId(sections, index),
            title: sectionTitle(section, draft),
            section,
            index,
          },
        ]
      : [],
  );
}
