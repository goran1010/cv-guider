import { use, useSyncExternalStore } from "react";
import {
  readWorkspace,
  type CvDraft,
  type Guideline,
  type Profile,
  type Workspace,
  type WorkspaceIssue,
} from "../core/index.ts";
import type { Update } from "../utils/update.ts";
import { WorkspaceStoreContext } from "../contextData/WorkspaceStoreContext.ts";
import type {
  WorkspaceState,
  WorkspaceStore,
} from "../utils/workspaceStore.ts";

export type IssuePath = readonly (string | number)[];

export interface IssueIndex {
  // issues whose path is exactly this one
  at(path: IssuePath): WorkspaceIssue[];
  // how many issues are at this path or below it
  countUnder(path: IssuePath): number;
}

function key(path: readonly PropertyKey[]): string {
  return path.map(String).join(".");
}

function indexIssues(issues: WorkspaceIssue[]): IssueIndex {
  const byPath = new Map<string, WorkspaceIssue[]>();
  for (const issue of issues) {
    const pathKey = key(issue.path);
    byPath.set(pathKey, [...(byPath.get(pathKey) ?? []), issue]);
  }
  return {
    at: (path) => byPath.get(key(path)) ?? [],
    countUnder(path) {
      const prefix = key(path);
      return issues.filter((issue) => {
        const issueKey = key(issue.path);
        return issueKey === prefix || issueKey.startsWith(`${prefix}.`);
      }).length;
    },
  };
}

const issueIndexes = new WeakMap<Workspace, IssueIndex>();

function issuesOf(workspace: Workspace): IssueIndex {
  let index = issueIndexes.get(workspace);
  if (!index) {
    index = indexIssues(readWorkspace(workspace).issues);
    issueIndexes.set(workspace, index);
  }
  return index;
}

export function useWorkspaceStore(): WorkspaceStore {
  const store = use(WorkspaceStoreContext);
  if (!store) throw new Error("No WorkspaceStoreContext provider");
  return store;
}

export function useWorkspaceState(): WorkspaceState {
  const store = useWorkspaceStore();
  return useSyncExternalStore(store.subscribe, store.getState);
}

// for pages under the layout, which shows a recovery screen instead when saved data is unreadable
export function useWorkspace(): Workspace {
  const state = useWorkspaceState();
  if (state.status !== "ready") throw new Error("The workspace isn't ready");
  return state.workspace;
}

export function useIssues(): IssueIndex {
  return issuesOf(useWorkspace());
}

export function useUpdateProfile(): (
  recipe: (profile: Profile) => Profile,
) => void {
  const store = useWorkspaceStore();
  return (recipe) => {
    store.update((workspace) => ({
      ...workspace,
      profile: recipe(workspace.profile),
    }));
  };
}

export function useUpdateGuideline(guidelineId: string): Update<Guideline> {
  const store = useWorkspaceStore();
  return (recipe) => {
    store.update((workspace) => ({
      ...workspace,
      guidelines: workspace.guidelines.map((guideline) =>
        guideline.id === guidelineId ? recipe(guideline) : guideline,
      ),
    }));
  };
}

export function useUpdateDraft(draftId: string): Update<CvDraft> {
  const store = useWorkspaceStore();
  return (recipe) => {
    store.update((workspace) => ({
      ...workspace,
      drafts: workspace.drafts.map((draft) =>
        draft.id === draftId
          ? { ...recipe(draft), updatedAt: new Date().toISOString() }
          : draft,
      ),
    }));
  };
}
