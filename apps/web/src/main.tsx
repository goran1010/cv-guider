// must stay first: see zod-config.ts
import "./zod-config.ts";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import "./index.css";
import { routes } from "./routes.tsx";
import { openBrowserStorage } from "./workspace/browser-storage.ts";
import { WorkspaceStoreContext } from "./workspace/context.ts";
import { STORAGE_KEY, createWorkspaceStore } from "./workspace/store.ts";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Missing #root element in index.html");
}

const router = createBrowserRouter(routes);
const { storage, persistent } = openBrowserStorage();
const store = createWorkspaceStore(storage, { persistent });

// another tab saved: show its data here too, so neither tab overwrites the other's work
window.addEventListener("storage", (event) => {
  if (
    event.storageArea === storage &&
    (event.key === STORAGE_KEY || event.key === null)
  ) {
    store.reload();
  }
});

createRoot(rootElement).render(
  <StrictMode>
    <WorkspaceStoreContext value={store}>
      <RouterProvider router={router} />
    </WorkspaceStoreContext>
  </StrictMode>,
);
