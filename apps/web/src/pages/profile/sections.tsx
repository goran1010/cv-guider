import type { Profile } from "@cv-guider/core";
import type { ReactNode } from "react";
import { BasicsEditor } from "./BasicsEditor.tsx";
import { EducationEditor } from "./EducationEditor.tsx";
import { ProjectsEditor } from "./ProjectsEditor.tsx";
import { WorkEditor } from "./WorkEditor.tsx";

export interface ProfileSection {
  id: keyof Profile;
  label: string;
  intro: string;
  editor: ReactNode;
  count?: (profile: Profile) => number;
}

export const PROFILE_SECTIONS: ProfileSection[] = [
  {
    id: "basics",
    label: "Basics",
    intro:
      "Your name and how to reach you. These go on every CV exactly as you write them here.",
    editor: <BasicsEditor />,
  },
  {
    id: "work",
    label: "Work",
    intro:
      "Every job you might mention, newest first. A CV picks the ones that fit.",
    editor: <WorkEditor />,
    count: (profile) => profile.work.length,
  },
  {
    id: "projects",
    label: "Projects",
    intro: "Things you built, on your own, in open source or at work.",
    editor: <ProjectsEditor />,
    count: (profile) => profile.projects.length,
  },
  {
    id: "education",
    label: "Education",
    intro: "Degrees, bootcamps and courses.",
    editor: <EducationEditor />,
    count: (profile) => profile.education.length,
  },
];
