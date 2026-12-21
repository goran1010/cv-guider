import { factCheck, type FactWarning } from "../../factCheck.ts";
import type { CvIntro } from "../../schemas/draft.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";
import { styleCheck, type StyleWarning } from "../../styleCheck.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import { reviseIntroSchemaFor } from "../knownIds.ts";
import { presentText } from "../map.ts";
import { REVISE_INTRO_SYSTEM_PROMPT } from "../prompts/reviseIntro.ts";
import {
  dataBlock,
  guidelinesBlock,
  preferencesBlocks,
  profileBlock,
} from "./blocks.ts";

interface ReviseIntroInput {
  profile: Profile;
  // only enabled guidelines are sent
  guidelines: readonly Guideline[];
  preferences: CvPreferences;
  intro: CvIntro;
  instruction: string;
}

interface ReviseIntroOptions {
  temperature?: number | undefined;
  signal?: AbortSignal | undefined;
  now?: string | undefined;
}

interface ReviseIntroResult {
  intro: CvIntro;
  // what the instruction asked for that isn't there and why, written to the person
  notFollowed?: string | undefined;
  warnings: (FactWarning | StyleWarning)[];
  usage: TokenUsage;
  attempts: number;
}

function reviseIntroUserMessage(
  {
    profile,
    guidelines,
    preferences,
    intro: { headline, summary },
    instruction,
  }: ReviseIntroInput,
  now?: Date,
): string {
  return [
    "Revise the headline and summary in these blocks.",
    ...preferencesBlocks(preferences),
    guidelinesBlock(guidelines),
    profileBlock(profile, now),
    dataBlock("headline_and_summary", {
      headline: headline ?? null,
      summary: summary ?? null,
    }),
    dataBlock("instruction", instruction),
  ].join("\n\n");
}

async function reviseIntro(
  client: LlmClient,
  input: ReviseIntroInput,
  {
    temperature,
    signal,
    now = new Date().toISOString(),
  }: ReviseIntroOptions = {},
): Promise<ReviseIntroResult> {
  const { profile, intro: before } = input;
  const { data, usage, attempts } = await client.completeJson({
    task: "revise-intro",
    system: REVISE_INTRO_SYSTEM_PROMPT,
    user: reviseIntroUserMessage(input, new Date(now)),
    schema: reviseIntroSchemaFor(input),
    temperature,
    signal,
  });
  // models touch up the one they weren't asked about, so the app holds on to it
  function revised(field: keyof CvIntro): string | undefined {
    if (!data.textsToChange.includes(field)) return before[field];
    return presentText(data[field]) ?? undefined;
  }

  const intro: CvIntro = {};
  const headline = revised("headline");
  if (headline !== undefined) intro.headline = headline;
  const summary = revised("summary");
  if (summary !== undefined) intro.summary = summary;
  const texts = { ...intro, sections: [] };
  return {
    intro,
    notFollowed: presentText(data.notFollowed) ?? undefined,
    warnings: [
      ...factCheck(texts, profile, new Date(now)),
      ...styleCheck(texts, profile),
    ],
    usage,
    attempts,
  };
}

export { reviseIntro, reviseIntroUserMessage };
export type { ReviseIntroInput, ReviseIntroOptions, ReviseIntroResult };
