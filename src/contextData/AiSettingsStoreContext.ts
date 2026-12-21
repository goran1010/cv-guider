import { createContext } from "react";
import type { AiSettingsStore } from "../utils/aiSettingsStore.ts";

export const AiSettingsStoreContext = createContext<AiSettingsStore | null>(
  null,
);
