import { aiSettingsSchema, type AiSettings } from "../core/index.ts";

export const AI_SETTINGS_KEY = "cv-guider:ai-settings";

export interface AiSettingsStore {
  // false when the browser blocks storage, so a key can only last for this tab
  readonly canRemember: boolean;
  // null until a key is set up
  getState: () => AiSettings | null;
  subscribe: (listener: () => void) => () => void;
  // returns what was saved: remember is off when the device's storage refused the key
  save: (settings: AiSettings) => AiSettings;
  forget: () => void;
  reload: () => void;
}

interface StoreOptions {
  // kept until the tab closes
  session: Storage;
  // kept on this device
  device: Storage;
  canRemember?: boolean;
}

function read(storage: Storage, remember: boolean): AiSettings | null {
  const raw = storage.getItem(AI_SETTINGS_KEY);
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = aiSettingsSchema.safeParse(value);
  return result.success ? { ...result.data, remember } : null;
}

function write(storage: Storage, settings: AiSettings): boolean {
  try {
    storage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function createAiSettingsStore({
  session,
  device,
  canRemember = true,
}: StoreOptions): AiSettingsStore {
  const load = () => read(session, false) ?? read(device, true);
  let state = load();
  const listeners = new Set<() => void>();

  function set(next: AiSettings | null) {
    state = next;
    listeners.forEach((listener) => {
      listener();
    });
  }

  function clear() {
    session.removeItem(AI_SETTINGS_KEY);
    device.removeItem(AI_SETTINGS_KEY);
  }

  return {
    canRemember,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    save(settings) {
      clear();
      const remembered =
        settings.remember && canRemember && write(device, settings);
      const saved = { ...settings, remember: remembered };
      if (!remembered) write(session, saved);
      set(saved);
      return saved;
    },
    forget() {
      clear();
      set(null);
    },
    reload() {
      set(load());
    },
  };
}
