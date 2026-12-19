import type { Profile } from "@cv-guider/core";
import type { ReactNode } from "react";
import { AwardsEditor } from "./AwardsEditor.tsx";
import { BasicsEditor } from "./BasicsEditor.tsx";
import { CertificatesEditor } from "./CertificatesEditor.tsx";
import { EducationEditor } from "./EducationEditor.tsx";
import { LanguagesEditor } from "./LanguagesEditor.tsx";
import { NotesEditor } from "./NotesEditor.tsx";
import { ProjectsEditor } from "./ProjectsEditor.tsx";
import { SkillsEditor } from "./SkillsEditor.tsx";
import { VolunteerEditor } from "./VolunteerEditor.tsx";
import { WorkEditor } from "./WorkEditor.tsx";

export interface ProfileSection {
  id: keyof Profile;
  label: string;
  intro: string;
  editor: ReactNode;
  // a section is either a list or a single form
  count?: (profile: Profile) => number;
  isFilled?: (profile: Profile) => boolean;
}

export const PROFILE_SECTIONS: ProfileSection[] = [
  {
    id: "basics",
    label: "Basics",
    intro:
      "Your name and how to reach you. These go on every CV exactly as you write them here.",
    editor: <BasicsEditor />,
    isFilled: ({ basics }) => basics.name.trim() !== "",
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
  {
    id: "skills",
    label: "Skills",
    intro: "Skills in groups. A CV picks which ones to show.",
    editor: <SkillsEditor />,
    count: (profile) => profile.skills.length,
  },
  {
    id: "languages",
    label: "Languages",
    intro: "Languages you speak, and how well.",
    editor: <LanguagesEditor />,
    count: (profile) => profile.languages.length,
  },
  {
    id: "certificates",
    label: "Certificates",
    intro: "Certifications and licenses.",
    editor: <CertificatesEditor />,
    count: (profile) => profile.certificates.length,
  },
  {
    id: "awards",
    label: "Awards",
    intro: "Prizes, scholarships and other recognition.",
    editor: <AwardsEditor />,
    count: (profile) => profile.awards.length,
  },
  {
    id: "volunteer",
    label: "Volunteering",
    intro: "Unpaid work: community, open-source stewardship, mentoring.",
    editor: <VolunteerEditor />,
    count: (profile) => profile.volunteer.length,
  },
  {
    id: "notes",
    label: "Notes",
    intro:
      "Anything about your career that fits nowhere else: what you're looking for, constraints, context. Background for writing a CV.",
    editor: <NotesEditor />,
    isFilled: ({ notes }) => notes.trim() !== "",
  },
];
