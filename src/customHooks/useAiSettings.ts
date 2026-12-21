import { use, useSyncExternalStore } from "react";
import type { AiSettings } from "../core/index.ts";
import { AiSettingsStoreContext } from "../contextData/AiSettingsStoreContext.ts";
import type { AiSettingsStore } from "../utils/aiSettingsStore.ts";

export function useAiSettingsStore(): AiSettingsStore {
  const store = use(AiSettingsStoreContext);
  if (!store) throw new Error("No AiSettingsStoreContext provider");
  return store;
}

export function useAiSettings(): AiSettings | null {
  const store = useAiSettingsStore();
  return useSyncExternalStore(store.subscribe, store.getState);
}
