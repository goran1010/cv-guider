import {
  BadgeCheck,
  Briefcase,
  FolderGit2,
  GraduationCap,
  HeartHandshake,
  Languages,
  NotebookPen,
  Trophy,
  UserRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Profile } from "../../../core/index.ts";

// also on a CV's sections, which draw from these
export const SECTION_ICONS: Record<keyof Profile, LucideIcon> = {
  basics: UserRound,
  projects: FolderGit2,
  work: Briefcase,
  education: GraduationCap,
  skills: Wrench,
  languages: Languages,
  certificates: BadgeCheck,
  awards: Trophy,
  volunteer: HeartHandshake,
  notes: NotebookPen,
};
