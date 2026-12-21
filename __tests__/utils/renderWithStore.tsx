import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { emptyWorkspace, type Workspace } from "../../src/core/index.ts";
import { WorkspaceStoreContext } from "../../src/contextData/WorkspaceStoreContext.ts";
import { memoryStorage } from "../../src/utils/memoryStorage.ts";
import {
  STORAGE_KEY,
  createWorkspaceStore,
  type WorkspaceStore,
} from "../../src/utils/workspaceStore.ts";

export function storeWith(
  workspace: Workspace = emptyWorkspace(),
): WorkspaceStore {
  const storage = memoryStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify(workspace));
  return createWorkspaceStore(storage);
}

export function workspaceOf(store: WorkspaceStore): Workspace {
  const state = store.getState();
  if (state.status !== "ready") throw new Error("expected a ready store");
  return state.workspace;
}

export function renderWithStore(ui: ReactNode, store = storeWith()) {
  return {
    ...render(
      <MemoryRouter>
        <WorkspaceStoreContext value={store}>{ui}</WorkspaceStoreContext>
      </MemoryRouter>,
    ),
    store,
  };
}
