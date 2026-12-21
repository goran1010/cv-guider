import type { DraftSectionKind } from "../../../core/index.ts";

// the profile section each kind draws from, as the profile editor names it
export const PROFILE_SECTION_NAMES: Record<DraftSectionKind, string> = {
  work: "Work",
  projects: "Projects",
  education: "Education",
  certificates: "Certificates",
  awards: "Awards",
  volunteer: "Volunteering",
  skills: "Skills",
  languages: "Languages",
};
