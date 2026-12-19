import { render } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { AiSettingsStoreContext } from "../ai/context.ts";
import {
  createAiSettingsStore,
  type AiSettingsStore,
} from "../ai/settings-store.ts";
import { routes } from "../routes.tsx";
import { WorkspaceStoreContext } from "../workspace/context.ts";
import { memoryStorage } from "../workspace/memory-storage.ts";
import {
  createWorkspaceStore,
  type WorkspaceStore,
} from "../workspace/store.ts";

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
