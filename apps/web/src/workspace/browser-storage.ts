import { memoryStorage } from "./memory-storage.ts";

// browser storage throws in some browsers when site data is blocked
export function openBrowserStorage(
  name: "localStorage" | "sessionStorage" = "localStorage",
): {
  storage: Storage;
  persistent: boolean;
} {
  try {
    const storage = window[name];
    const probe = "cv-guider:probe";
    storage.setItem(probe, probe);
    storage.removeItem(probe);
    return { storage, persistent: true };
  } catch {
    return { storage: memoryStorage(), persistent: false };
  }
}
