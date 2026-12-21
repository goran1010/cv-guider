import {
  hasOwnGuidance,
  isEmptyProfile,
  type Workspace,
} from "../../../core/index.ts";

// An example is stored with this as the time of its last change. Every change sets the
// real time, so it tells an example as it came from one the person worked on.
export const EXAMPLE_TIME = "2026-01-01T00:00:00.000Z";

export const isExample = ({ updatedAt }: Workspace): boolean =>
  updatedAt === EXAMPLE_TIME;

// whether there's anything of the person's own to lose
export function hasOwnData(workspace: Workspace): boolean {
  return (
    !isExample(workspace) &&
    (workspace.drafts.length > 0 ||
      hasOwnGuidance(workspace) ||
      !isEmptyProfile(workspace.profile))
  );
}
