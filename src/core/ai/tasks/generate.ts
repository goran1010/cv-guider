import { factCheck, type FactWarning } from "../../factCheck.ts";
import type { CvDraft } from "../../schemas/draft.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { Profile } from "../../schemas/profile.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import {
  generateSchemaFor,
  withSkillsInTheirGroups,
  withoutRepeats,
} from "../knownIds.ts";
import { fromGenerateWire, type DraftBase } from "../map.ts";
import { GENERATE_SYSTEM_PROMPT } from "../prompts/generate.ts";
import {
  dataBlock,
  guidelinesBlock,
  preferencesBlocks,
  profileBlock,
} from "./blocks.ts";

interface GenerateInput {
  profile: Profile;
  // only enabled guidelines are sent
  guidelines: readonly Guideline[];
  // only accepted recommendations from its approach are sent
  draft: DraftBase;
}

interface GenerateOptions {
  temperature?: number | undefined;
  signal?: AbortSignal | undefined;
  now?: string | undefined;
}

interface GenerateResult {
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

function generateUserMessage(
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

async function generate(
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
    temperature,
    signal,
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

export { generate, generateUserMessage };
export type { GenerateInput, GenerateOptions, GenerateResult };
