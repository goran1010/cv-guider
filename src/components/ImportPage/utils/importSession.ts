import { useState } from "react";
import * as z from "zod";
import {
  emptyWorkspace,
  readWorkspace,
  type ImportedCv,
  type Profile,
} from "../../../core/index.ts";
import { openBrowserStorage } from "../../../utils/browserStorage.ts";

const IMPORT_KEY = "cv-guider:import";

export interface ImportSession {
  text: string;
  // set once the person has gone on to what the AI gets
  name?: string | undefined;
  // what the AI made of it
  found?: ImportedCv | undefined;
}

const NOTHING: ImportSession = { text: "" };

// as forgiving as it is for saved info: what's missing is for the person to fill in
const isProfile = (value: unknown) =>
  readWorkspace({ ...emptyWorkspace(), profile: value }).readable;

const sessionSchema = z.object({
  text: z.string(),
  name: z.string().optional(),
  found: z
    .object({
      profile: z.custom<Profile>(isProfile),
      leftOver: z.array(z.string()),
      notInText: z.array(z.string()),
    })
    .optional(),
});

function read(storage: Storage): ImportSession {
  try {
    return sessionSchema.parse(
      JSON.parse(storage.getItem(IMPORT_KEY) ?? "null"),
    );
  } catch {
    return NOTHING;
  }
}

const sessionStorageOrMemory = () =>
  openBrowserStorage("sessionStorage").storage;

export function forgetImport(): void {
  sessionStorageOrMemory().removeItem(IMPORT_KEY);
}

// Kept in this tab only, so it's still there after getting a key in Settings, and when a
// phone has thrown the tab out of its memory in between.
export function useImportSession() {
  const [storage] = useState(sessionStorageOrMemory);
  const [session, setSession] = useState(() => read(storage));
  const save = (next: ImportSession) => {
    setSession(next);
    try {
      storage.setItem(IMPORT_KEY, JSON.stringify(next));
    } catch {
      // no room: it lasts as long as the page is open
    }
  };
  const forget = () => {
    setSession(NOTHING);
    storage.removeItem(IMPORT_KEY);
  };
  return { session, save, forget };
}
