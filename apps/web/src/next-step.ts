import {
  isEmptyProfile,
  profileItemNames,
  type CvDraft,
  type Workspace,
} from "@cv-guider/core";

export interface NextStep {
  to: string;
  label: string;
}

export function byLastEdit(a: CvDraft, b: CvDraft): number {
  return b.updatedAt.localeCompare(a.updatedAt);
}

// where somebody goes on from here: the profile until there's something in it for a CV,
// then a CV
export function nextStep({ profile, drafts }: Workspace): NextStep {
  const [latest] = drafts.toSorted(byLastEdit);
  if (latest !== undefined) {
    return {
      to: `/cvs/${latest.id}`,
      label: `Go on with ${latest.name.trim() || "your CV"}`,
    };
  }
  if (profileItemNames(profile).size > 0) {
    return { to: "/cvs/new", label: "Make your first CV" };
  }
  return isEmptyProfile(profile)
    ? { to: "/profile/basics", label: "Start with your profile" }
    : {
        to:
          profile.basics.name.trim() === ""
            ? "/profile/basics"
            : "/profile/projects",
        label: "Go on with your profile",
      };
}
