import {
  factCheck,
  numberSources,
  profileItemNames,
  styleCheck,
  type CvDraft,
  type Profile,
} from "../../../core/index.ts";
import type {
  FieldNote,
  FieldNotes,
} from "../../../contextData/FieldNotesContext.ts";
import type { IssuePath } from "../../../customHooks/useWorkspace.ts";

const LIST = new Intl.ListFormat("en");
const MOST_NAMES = 3;

function listed(names: readonly string[]): string {
  const more = names.length - MOST_NAMES;
  return LIST.format(
    more > 0 ? [...names.slice(0, MOST_NAMES), `${String(more)} more`] : names,
  );
}

export interface ToCheck {
  // within the CV
  path: IssuePath;
  message: string;
}

// numbers and claims the profile doesn't back
export function thingsToCheck(draft: CvDraft, profile: Profile): ToCheck[] {
  // the editor has its own way to show items and skills the profile doesn't have
  const aboutTexts = factCheck(draft, profile).filter(
    ({ kind }) => kind === "unsupported-number",
  );
  return [...aboutTexts, ...styleCheck(draft, profile)];
}

// What the checks say about a CV's texts, by field: numbers and claims the profile doesn't
// back, and where the headline's and summary's numbers come from.
export function draftNotes(
  draft: CvDraft,
  profile: Profile,
  draftPath: IssuePath,
): FieldNotes {
  const byPath = new Map<string, FieldNote[]>();
  const add = (path: IssuePath, note: FieldNote) => {
    const key = [...draftPath, ...path].join(".");
    byPath.set(key, [...(byPath.get(key) ?? []), note]);
  };

  for (const { path, message } of thingsToCheck(draft, profile)) {
    add(path, { tone: "check", text: message });
  }

  const names = profileItemNames(profile);
  for (const source of numberSources(draft, profile)) {
    const places = [
      ...source.itemIds.map((id) => names.get(id) ?? ""),
      ...(source.inNotes ? ["your notes"] : []),
    ].filter((name) => name.trim() !== "");
    if (places.length > 0) {
      add([source.field], {
        tone: "info",
        text: `${source.number} is in ${listed(places)}`,
      });
    }
  }

  return {
    at: (path) => byPath.get(path.join(".")) ?? [],
    checksUnder(path) {
      const prefix = path.join(".");
      return [...byPath]
        .filter(([key]) => key === prefix || key.startsWith(`${prefix}.`))
        .flatMap(([, notes]) => notes)
        .filter(({ tone }) => tone === "check").length;
    },
  };
}
