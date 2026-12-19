import { profileForAi } from "../../profile-for-ai.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";

// "<" is escaped so that text in the data can't close a block early
export function dataBlock(tag: string, value: unknown): string {
  return `<${tag}>\n${JSON.stringify(value).replaceAll("<", "\\u003c")}\n</${tag}>`;
}

export function preferencesBlock({
  templateId: _,
  ...preferences
}: CvPreferences): string {
  return dataBlock("preferences", preferences);
}

// origin tells the model which of two guidelines wins when they disagree
export function guidelinesBlock(guidelines: readonly Guideline[]): string {
  return dataBlock(
    "guidelines",
    guidelines
      .filter(({ enabled }) => enabled)
      .map(({ id, text, category, origin }) => ({
        id,
        text,
        category,
        origin,
      })),
  );
}

export function profileBlock(profile: Profile): string {
  return dataBlock("profile", profileForAi(profile));
}
