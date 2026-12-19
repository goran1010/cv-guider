import type { AiSettings } from "@cv-guider/core";
import { use, useSyncExternalStore } from "react";
import { AiSettingsStoreContext } from "./context.ts";
import type { AiSettingsStore } from "./settings-store.ts";

export function useAiSettingsStore(): AiSettingsStore {
  const store = use(AiSettingsStoreContext);
  if (!store) throw new Error("No AiSettingsStoreContext provider");
  return store;
}

export function useAiSettings(): AiSettings | null {
  const store = useAiSettingsStore();
  return useSyncExternalStore(store.subscribe, store.getState);
}
