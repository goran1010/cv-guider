import { createContext, use } from "react";
import type { IssuePath } from "../customHooks/useWorkspace.ts";

// something worth knowing about a field's text. Unlike an issue, it never makes the
// field invalid
export interface FieldNote {
  // "check" is for the person to look at; "info" only explains
  tone: "check" | "info";
  text: string;
}

export interface FieldNotes {
  at(path: IssuePath): readonly FieldNote[];
  // how many there are to check at this path or below it
  checksUnder(path: IssuePath): number;
}

export const FieldNotesContext = createContext<FieldNotes>({
  at: () => [],
  checksUnder: () => 0,
});

export function useFieldNotes(): FieldNotes {
  return use(FieldNotesContext);
}
