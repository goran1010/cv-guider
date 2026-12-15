import type { DraftSectionKind } from "../schemas/draft.ts";

export interface CvLabels {
  present: string;
  sections: Record<DraftSectionKind, string>;
  technologies: string;
}

const ENGLISH: CvLabels = {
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
};

const LABELS: Partial<Record<string, CvLabels>> = { en: ENGLISH };

// by base language ("en" for "en-GB"), English until other languages are written
export function cvLabels(language: string): CvLabels {
  const [base = ""] = language.split("-");
  return LABELS[base] ?? ENGLISH;
}
