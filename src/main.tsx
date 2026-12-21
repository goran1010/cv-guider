// must stay first: see zod-config.ts
import "./utils/zodConfig.ts";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { AiSettingsStoreContext } from "./contextData/AiSettingsStoreContext.ts";
import {
  AI_SETTINGS_KEY,
  createAiSettingsStore,
} from "./utils/aiSettingsStore.ts";
import "./styles/index.css";
import { routes } from "./routes.tsx";
import { openBrowserStorage } from "./utils/browserStorage.ts";
import { WorkspaceStoreContext } from "./contextData/WorkspaceStoreContext.ts";
import { STORAGE_KEY, createWorkspaceStore } from "./utils/workspaceStore.ts";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Missing #root element in index.html");
}

const router = createBrowserRouter(routes);
const { storage, persistent } = openBrowserStorage();
const store = createWorkspaceStore(storage, { persistent });
const aiSettingsStore = createAiSettingsStore({
  session: openBrowserStorage("sessionStorage").storage,
  device: storage,
  canRemember: persistent,
});

// another tab saved: show its data here too, so neither tab overwrites the other's
// work. A null key means it cleared everything
window.addEventListener("storage", (event) => {
  if (event.storageArea !== storage) return;
  if (event.key === STORAGE_KEY || event.key === null) store.reload();
  if (event.key === AI_SETTINGS_KEY || event.key === null) {
    aiSettingsStore.reload();
  }
});

createRoot(rootElement).render(
  <StrictMode>
    <WorkspaceStoreContext value={store}>
      <AiSettingsStoreContext value={aiSettingsStore}>
        <RouterProvider router={router} />
      </AiSettingsStoreContext>
    </WorkspaceStoreContext>
  </StrictMode>,
);
