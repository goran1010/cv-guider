import {
  hasOwnGuidance,
  isEmptyProfile,
  type Workspace,
} from "@cv-guider/core";

// whether there's anything of the person's own to lose
export function hasData(workspace: Workspace): boolean {
  return (
    workspace.drafts.length > 0 ||
    hasOwnGuidance(workspace) ||
    !isEmptyProfile(workspace.profile)
  );
}
