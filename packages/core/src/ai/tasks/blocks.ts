import { profileForAi } from "../../profile-for-ai.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";

// "<" is escaped so that text in the data can't close a block early
export function dataBlock(tag: string, value: unknown): string {
  return `<${tag}>\n${JSON.stringify(value).replaceAll("<", "\\u003c")}\n</${tag}>`;
}

// the job description gets a block of its own: the employer wrote it, so it isn't one
// of the person's wishes
export function preferencesBlocks({
  templateId: _,
  jobDescription,
  ...preferences
}: CvPreferences): string[] {
  return [
    dataBlock("preferences", preferences),
    ...(jobDescription === undefined
      ? []
      : [dataBlock("job_description", jobDescription)]),
  ];
}

// origin tells the model which of two guidelines wins when they disagree, and a caveat
// where one holds
export function guidelinesBlock(guidelines: readonly Guideline[]): string {
  return dataBlock(
    "guidelines",
    guidelines
      .filter(({ enabled }) => enabled)
      .map(({ id, text, category, origin, caveat }) => ({
        id,
        text,
        category,
        origin,
        caveat,
      })),
  );
}

export function profileBlock(profile: Profile, now?: Date): string {
  return dataBlock("profile", profileForAi(profile, now));
}
