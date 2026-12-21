import { profileForAi } from "../../profileForAi.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";
import { GUIDELINE_GROUPS } from "../guidelineStrength.ts";

// "<" is escaped so that text in the data can't close a block early
function dataBlock(tag: string, value: unknown): string {
  return `<${tag}>\n${JSON.stringify(value).replaceAll("<", "\\u003c")}\n</${tag}>`;
}

// the job description gets a block of its own: the employer wrote it, so it isn't one
// of the person's wishes
function preferencesBlocks({
  templateId: _,
  jobDescription,
  length,
  ...preferences
}: CvPreferences): string[] {
  const blocks = [
    dataBlock("preferences", {
      ...preferences,
      // a model reads "auto" as a length the person asked for
      length: length === "auto" ? "left open" : length,
    }),
  ];
  if (jobDescription !== undefined) {
    blocks.push(dataBlock("job_description", jobDescription));
  }
  return blocks;
}

// in groups, so the model sees which of two guidelines wins when they disagree; a caveat
// tells it where one holds
function guidelinesBlock(guidelines: readonly Guideline[]): string {
  const enabled = guidelines.filter((guideline) => guideline.enabled);
  const groups: Record<
    string,
    Pick<Guideline, "id" | "text" | "category" | "caveat">[]
  > = {};
  for (const { origin, name } of GUIDELINE_GROUPS) {
    const entries = enabled
      .filter((guideline) => guideline.origin === origin)
      .map(({ id, text, category, caveat }) => ({
        id,
        text,
        category,
        caveat,
      }));
    if (entries.length > 0) groups[name] = entries;
  }
  return dataBlock("guidelines", groups);
}

function profileBlock(profile: Profile, now?: Date): string {
  return dataBlock("profile", profileForAi(profile, now));
}

export { dataBlock, guidelinesBlock, preferencesBlocks, profileBlock };
