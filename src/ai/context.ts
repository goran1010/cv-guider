import { createContext } from "react";
import type { AiSettingsStore } from "./settings-store.ts";

export const AiSettingsStoreContext = createContext<AiSettingsStore | null>(
  null,
);
