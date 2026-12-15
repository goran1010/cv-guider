import { render } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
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
}

export function renderApp({
  path = "/",
  store = createWorkspaceStore(memoryStorage()),
}: RenderAppOptions = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <WorkspaceStoreContext value={store}>
      <RouterProvider router={router} />
    </WorkspaceStoreContext>,
  );
  return { ...result, router, store };
}
