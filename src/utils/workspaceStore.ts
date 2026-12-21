import {
  newWorkspace,
  readWorkspace,
  withCvsInStep,
  type Workspace,
  type WorkspaceIssue,
} from "../core/index.ts";

export const STORAGE_KEY = "cv-guider:workspace";

export type WorkspaceState =
  | {
      status: "ready";
      workspace: Workspace;
      // the last change couldn't be written to storage
      saveFailed: boolean;
    }
  | {
      status: "unreadable";
      raw: string;
      // null when the saved text isn't JSON at all
      issues: WorkspaceIssue[] | null;
    };

export interface WorkspaceStore {
  // false when the browser blocks storage and changes last only for this tab
  readonly persistent: boolean;
  getState: () => WorkspaceState;
  subscribe: (listener: () => void) => () => void;
  update: (recipe: (workspace: Workspace) => Workspace) => void;
  replace: (workspace: Workspace) => void;
  reset: () => void;
  reload: () => void;
}

interface StoreOptions {
  now?: () => Date;
  persistent?: boolean;
}

function load(storage: Storage, now: () => Date): WorkspaceState {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) {
    return {
      status: "ready",
      workspace: newWorkspace(now()),
      saveFailed: false,
    };
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { status: "unreadable", raw, issues: null };
  }
  const result = readWorkspace(value);
  return result.readable
    ? {
        status: "ready",
        workspace: withCvsInStep(result.workspace),
        saveFailed: false,
      }
    : { status: "unreadable", raw, issues: result.issues };
}

export function createWorkspaceStore(
  storage: Storage,
  { now = () => new Date(), persistent = true }: StoreOptions = {},
): WorkspaceStore {
  let state = load(storage, now);
  const listeners = new Set<() => void>();

  function set(next: WorkspaceState) {
    state = next;
    listeners.forEach((listener) => {
      listener();
    });
  }

  function save(workspace: Workspace) {
    let saveFailed = false;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      saveFailed = true;
    }
    set({ status: "ready", workspace, saveFailed });
  }

  return {
    persistent,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    update(recipe) {
      // unreadable saved data is never overwritten by an edit; the user decides first
      if (state.status !== "ready") return;
      const before = state.workspace;
      save({
        ...withCvsInStep(recipe(before), before),
        updatedAt: now().toISOString(),
      });
    },
    replace(workspace) {
      save(withCvsInStep(workspace));
    },
    reset() {
      storage.removeItem(STORAGE_KEY);
      set({
        status: "ready",
        workspace: newWorkspace(now()),
        saveFailed: false,
      });
    },
    reload() {
      set(load(storage, now));
    },
  };
}
