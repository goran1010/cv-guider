import { memoryStorage } from "./memory-storage.ts";

// localStorage throws in some browsers when site data is blocked
export function openBrowserStorage(): {
  storage: Storage;
  persistent: boolean;
} {
  try {
    const storage = window.localStorage;
    const probe = "cv-guider:probe";
    storage.setItem(probe, probe);
    storage.removeItem(probe);
    return { storage, persistent: true };
  } catch {
    return { storage: memoryStorage(), persistent: false };
  }
}
