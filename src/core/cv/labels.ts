import type { DraftSectionKind } from "../schemas/draft.ts";
import type { CvLanguage } from "../schemas/preferences.ts";

export interface CvLabels {
  present: string;
  sections: Record<DraftSectionKind, string>;
  technologies: string;
}

const LABELS: Record<CvLanguage, CvLabels> = {
  en: {
    present: "Present",
    sections: {
      work: "Experience",
      projects: "Projects",
      education: "Education",
      certificates: "Certificates",
      awards: "Awards",
      volunteer: "Volunteering",
      skills: "Skills",
      languages: "Languages",
    },
    technologies: "Technologies",
  },
};

export function cvLabels(language: CvLanguage): CvLabels {
  return LABELS[language];
}
