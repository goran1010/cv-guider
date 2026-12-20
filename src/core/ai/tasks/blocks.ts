import { profileForAi } from "../../profile-for-ai.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";
import { GUIDELINE_GROUPS } from "../guideline-strength.ts";

// "<" is escaped so that text in the data can't close a block early
export function dataBlock(tag: string, value: unknown): string {
  return `<${tag}>\n${JSON.stringify(value).replaceAll("<", "\\u003c")}\n</${tag}>`;
}

// the job description gets a block of its own: the employer wrote it, so it isn't one
// of the person's wishes
export function preferencesBlocks({
  templateId: _,
  jobDescription,
  length,
  ...preferences
}: CvPreferences): string[] {
  return [
    dataBlock("preferences", {
      ...preferences,
      // a model reads "auto" as a length the person asked for
      length: length === "auto" ? "left open" : length,
    }),
    ...(jobDescription === undefined
      ? []
      : [dataBlock("job_description", jobDescription)]),
  ];
}

// in groups, so the model sees which of two guidelines wins when they disagree; a caveat
// tells it where one holds
export function guidelinesBlock(guidelines: readonly Guideline[]): string {
  const enabled = guidelines.filter((guideline) => guideline.enabled);
  const groups = GUIDELINE_GROUPS.map(({ origin, name }) => [
    name,
    enabled
      .filter((guideline) => guideline.origin === origin)
      .map(({ id, text, category, caveat }) => ({
        id,
        text,
        category,
        caveat,
      })),
  ]).filter(([, entries]) => entries?.length !== 0);
  return dataBlock("guidelines", Object.fromEntries(groups));
}

export function profileBlock(profile: Profile, now?: Date): string {
  return dataBlock("profile", profileForAi(profile, now));
}
