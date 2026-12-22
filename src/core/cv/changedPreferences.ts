import type { CvDraft } from "../schemas/draft.ts";
import type { CvPreferences } from "../schemas/preferences.ts";

// what the AI goes by, in the order they're asked for
const FOR_THE_AI = [
  "targetRole",
  "length",
  "jobDescription",
  "market",
  "tone",
  "customInstructions",
  "language",
] as const satisfies (keyof CvPreferences)[];

type PreferenceForAi = (typeof FOR_THE_AI)[number];

// What somebody has changed about what a CV is for since the AI last wrote it, which the
// text knows nothing of.
function changedPreferences({
  preferences,
  writtenBy,
  suggestion,
}: CvDraft): PreferenceForAi[] {
  const before = (suggestion?.writtenBy ?? writtenBy)?.preferences;
  if (before === undefined) return [];
  return FOR_THE_AI.filter((key) => preferences[key] !== before[key]);
}

export { changedPreferences };
export type { PreferenceForAi };
