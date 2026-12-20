import { factCheck, type FactWarning } from "../../fact-check.ts";
import type { CvDraft } from "../../schemas/draft.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { Profile } from "../../schemas/profile.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import {
  generateSchemaFor,
  withSkillsInTheirGroups,
  withoutRepeats,
} from "../known-ids.ts";
import { fromGenerateWire, type DraftBase } from "../map.ts";
import { GENERATE_SYSTEM_PROMPT } from "../prompts/generate.ts";
import {
  dataBlock,
  guidelinesBlock,
  preferencesBlocks,
  profileBlock,
} from "./blocks.ts";

export interface GenerateInput {
  profile: Profile;
  // only enabled guidelines are sent
  guidelines: readonly Guideline[];
  // only accepted recommendations from its approach are sent
  draft: DraftBase;
}

export interface GenerateOptions {
  temperature?: number;
  signal?: AbortSignal;
  now?: string;
}

export interface GenerateResult {
  draft: CvDraft;
  warnings: FactWarning[];
  usage: TokenUsage;
  attempts: number;
}

function acceptedRecommendations({ approach }: DraftBase): string[] {
  return (approach?.recommendations ?? [])
    .filter(({ decision }) => decision === "accepted")
    .map(({ text, userEdit }) => userEdit ?? text);
}

export function generateUserMessage(
  { profile, guidelines, draft }: GenerateInput,
  now?: Date,
): string {
  return [
    "Write the CV from these blocks.",
    ...preferencesBlocks(draft.preferences),
    guidelinesBlock(guidelines),
    dataBlock("recommendations", acceptedRecommendations(draft)),
    profileBlock(profile, now),
  ].join("\n\n");
}

export async function generate(
  client: LlmClient,
  input: GenerateInput,
  { temperature, signal, now = new Date().toISOString() }: GenerateOptions = {},
): Promise<GenerateResult> {
  const { data, usage, attempts } = await client.completeJson({
    task: "generate",
    system: GENERATE_SYSTEM_PROMPT,
    user: generateUserMessage(input, new Date(now)),
    schema: generateSchemaFor({
      profile: input.profile,
      preferences: input.draft.preferences,
    }),
    ...(temperature === undefined ? {} : { temperature }),
    ...(signal === undefined ? {} : { signal }),
  });
  const usedItems = new Set<string>();
  const sections = data.sections
    .map((section) =>
      withoutRepeats(
        withSkillsInTheirGroups(section, input.profile.skills),
        usedItems,
      ),
    )
    .filter(({ items }) => items.length > 0);
  const draft = fromGenerateWire(
    { ...data, sections },
    input.draft,
    {
      recommendations: acceptedRecommendations(input.draft),
      guidelineIds: input.guidelines
        .filter(({ enabled }) => enabled)
        .map(({ id }) => id),
    },
    now,
  );
  return {
    draft,
    warnings: factCheck(draft, input.profile, new Date(now)),
    usage,
    attempts,
  };
}
