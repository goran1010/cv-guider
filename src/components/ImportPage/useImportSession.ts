import { useState } from "react";
import * as z from "zod";
import {
  emptyWorkspace,
  readWorkspace,
  type ImportedCv,
  type Profile,
} from "../../core/index.ts";
import { openBrowserStorage } from "../../utils/browserStorage.ts";

const IMPORT_KEY = "cv-guider:import";

// how far the person has got, and what the import holds by then
type ImportSession =
  | { kind: "cv-text"; text: string }
  | { kind: "what-is-sent"; text: string; name: string }
  | { kind: "look-it-over"; text: string; name: string; found: ImportedCv };

const NOTHING: ImportSession = { kind: "cv-text", text: "" };

// as forgiving as it is for saved info: what's missing is for the person to fill in
function isProfile(value: unknown): boolean {
  return readWorkspace({ ...emptyWorkspace(), profile: value }).readable;
}

const foundSchema = z.object({
  profile: z.custom<Profile>(isProfile),
  leftOver: z.array(z.string()),
  notInText: z.array(z.string()),
});

const sessionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("cv-text"), text: z.string() }),
  z.object({
    kind: z.literal("what-is-sent"),
    text: z.string(),
    name: z.string(),
  }),
  z.object({
    kind: z.literal("look-it-over"),
    text: z.string(),
    name: z.string(),
    found: foundSchema,
  }),
]);

function read(storage: Storage): ImportSession {
  try {
    return sessionSchema.parse(
      JSON.parse(storage.getItem(IMPORT_KEY) ?? "null"),
    );
  } catch {
    return NOTHING;
  }
}

function sessionStorageOrMemory(): Storage {
  return openBrowserStorage("sessionStorage").storage;
}

function forgetImport(): void {
  sessionStorageOrMemory().removeItem(IMPORT_KEY);
}

// Kept in this tab only, so it's still there after getting a key in Settings, and when a
// phone has thrown the tab out of its memory in between.
function useImportSession() {
  const [storage] = useState(sessionStorageOrMemory);
  const [session, setSession] = useState(() => read(storage));

  function save(next: ImportSession) {
    setSession(next);
    try {
      storage.setItem(IMPORT_KEY, JSON.stringify(next));
    } catch {
      // no room: it lasts as long as the page is open
    }
  }

  function forget() {
    setSession(NOTHING);
    storage.removeItem(IMPORT_KEY);
  }

  return { session, save, forget };
}

export { forgetImport, useImportSession };
