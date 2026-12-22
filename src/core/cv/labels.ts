import type { DraftSectionKind } from "../schemas/draft.ts";
import type { CvLanguage } from "../schemas/preferences.ts";

interface CvLabels {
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

function cvLabels(language: CvLanguage): CvLabels {
  return LABELS[language];
}

export { cvLabels };
export type { CvLabels };
