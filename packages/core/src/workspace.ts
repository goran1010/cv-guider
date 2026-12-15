import type * as z from "zod";
import type { Profile } from "./schemas/profile.ts";
import {
  WORKSPACE_SCHEMA_VERSION,
  workspaceSchema,
  type Workspace,
} from "./schemas/workspace.ts";

export type WorkspaceIssue = z.core.$ZodIssue;

export type ReadWorkspaceResult =
  | { readable: true; workspace: Workspace; issues: WorkspaceIssue[] }
  | { readable: false; issues: WorkspaceIssue[] };

export function emptyProfile(): Profile {
  return {
    basics: { name: "", links: [] },
    work: [],
    projects: [],
    education: [],
    certificates: [],
    awards: [],
    volunteer: [],
    languages: [],
    skills: [],
    notes: "",
  };
}

export function emptyWorkspace(now = new Date()): Workspace {
  return {
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    profile: emptyProfile(),
    resources: [],
    guidelines: [],
    drafts: [],
    updatedAt: now.toISOString(),
  };
}

const CONTENT_ISSUE_CODES = new Set<WorkspaceIssue["code"]>([
  "custom",
  "invalid_format",
  "too_small",
  "too_big",
]);

// a value the user can fix in a field (blank, half typed, malformed); anything else
// means the data has another shape than the schema's and can't be edited safely
function isContentIssue(issue: WorkspaceIssue): boolean {
  if (issue.code === "invalid_union") {
    return issue.errors.some((branch) => branch.every(isContentIssue));
  }
  return CONTENT_ISSUE_CODES.has(issue.code);
}

// Saved data can be incomplete while it's being edited, so a workspace with only
// content issues is still readable; the issues go back to show next to their fields.
export function readWorkspace(value: unknown): ReadWorkspaceResult {
  const result = workspaceSchema.safeParse(value);
  if (result.success) {
    return { readable: true, workspace: result.data, issues: [] };
  }
  const { issues } = result.error;
  if (!issues.every(isContentIssue)) {
    return {
      readable: false,
      issues: issues.filter((issue) => !isContentIssue(issue)),
    };
  }
  // every structural check passed, so the value has the Workspace shape
  return { readable: true, workspace: value as Workspace, issues };
}
