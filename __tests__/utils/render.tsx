import { render } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { AiSettingsStoreContext } from "../../src/contextData/AiSettingsStoreContext.ts";
import {
  createAiSettingsStore,
  type AiSettingsStore,
} from "../../src/utils/aiSettingsStore.ts";
import { routes } from "../../src/routes.tsx";
import { WorkspaceStoreContext } from "../../src/contextData/WorkspaceStoreContext.ts";
import { memoryStorage } from "../../src/utils/memoryStorage.ts";
import {
  createWorkspaceStore,
  type WorkspaceStore,
} from "../../src/utils/workspaceStore.ts";

interface RenderAppOptions {
  path?: string;
  store?: WorkspaceStore;
  aiSettingsStore?: AiSettingsStore;
}

export function memoryAiSettingsStore(): AiSettingsStore {
  return createAiSettingsStore({
    session: memoryStorage(),
    device: memoryStorage(),
  });
}

export function renderApp({
  path = "/",
  store = createWorkspaceStore(memoryStorage()),
  aiSettingsStore = memoryAiSettingsStore(),
}: RenderAppOptions = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <WorkspaceStoreContext value={store}>
      <AiSettingsStoreContext value={aiSettingsStore}>
        <RouterProvider router={router} />
      </AiSettingsStoreContext>
    </WorkspaceStoreContext>,
  );
  return { ...result, router, store, aiSettingsStore };
}
