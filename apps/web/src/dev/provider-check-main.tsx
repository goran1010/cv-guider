// Dev-only page (dev/provider-check.html): calls a provider straight from the
// browser with a pasted key, the way the app's own-key path will. Not part of
// the production build, which only takes index.html.

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ProviderCheck } from "./ProviderCheck.tsx";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Missing #root element");
}

createRoot(rootElement).render(
  <StrictMode>
    <ProviderCheck />
  </StrictMode>,
);
