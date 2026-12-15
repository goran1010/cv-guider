import { factCheck, type FactWarning } from "../../fact-check.ts";
import { profileForAi } from "../../profile-for-ai.ts";
import type { CvDraft } from "../../schemas/draft.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { Profile } from "../../schemas/profile.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import { fromGenerateWire, type DraftBase } from "../map.ts";
import { GENERATE_SYSTEM_PROMPT } from "../prompts/generate.ts";
import { generateWireSchema } from "../wire.ts";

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

// "<" is escaped so that text in the data can't close a block early
function block(tag: string, value: unknown): string {
  return `<${tag}>\n${JSON.stringify(value).replaceAll("<", "\\u003c")}\n</${tag}>`;
}

export function generateUserMessage({
  profile,
  guidelines,
  draft,
}: GenerateInput): string {
  const { templateId: _, ...preferences } = draft.preferences;
  return [
    "Write the CV from these blocks.",
    block("preferences", preferences),
    block(
      "guidelines",
      guidelines
        .filter(({ enabled }) => enabled)
        .map(({ id, text, category }) => ({ id, text, category })),
    ),
    block(
      "recommendations",
      (draft.approach?.recommendations ?? [])
        .filter(({ decision }) => decision === "accepted")
        .map(({ text, userEdit }) => userEdit ?? text),
    ),
    block("profile", profileForAi(profile)),
  ].join("\n\n");
}

export async function generate(
  client: LlmClient,
  input: GenerateInput,
  { temperature, signal, now }: GenerateOptions = {},
): Promise<GenerateResult> {
  const { data, usage, attempts } = await client.completeJson({
    task: "generate",
    system: GENERATE_SYSTEM_PROMPT,
    user: generateUserMessage(input),
    schema: generateWireSchema,
    ...(temperature === undefined ? {} : { temperature }),
    ...(signal === undefined ? {} : { signal }),
  });
  const draft = fromGenerateWire(data, input.draft, now);
  return { draft, warnings: factCheck(draft, input.profile), usage, attempts };
}
