import { factCheck, type FactWarning } from "../../fact-check.ts";
import type { CvIntro } from "../../schemas/draft.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";
import { styleCheck, type StyleWarning } from "../../style-check.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import { reviseIntroSchemaFor } from "../known-ids.ts";
import { optionalField, presentText } from "../map.ts";
import { REVISE_INTRO_SYSTEM_PROMPT } from "../prompts/revise-intro.ts";
import {
  dataBlock,
  guidelinesBlock,
  preferencesBlocks,
  profileBlock,
} from "./blocks.ts";

export interface ReviseIntroInput {
  profile: Profile;
  // only enabled guidelines are sent
  guidelines: readonly Guideline[];
  preferences: CvPreferences;
  intro: CvIntro;
  instruction: string;
}

export interface ReviseIntroOptions {
  temperature?: number;
  signal?: AbortSignal;
  now?: string;
}

export interface ReviseIntroResult {
  intro: CvIntro;
  // what the instruction asked for that isn't there and why, written to the person
  notFollowed?: string;
  warnings: (FactWarning | StyleWarning)[];
  usage: TokenUsage;
  attempts: number;
}

export function reviseIntroUserMessage(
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

export async function reviseIntro(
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
    ...(temperature === undefined ? {} : { temperature }),
    ...(signal === undefined ? {} : { signal }),
  });
  // models touch up the one they weren't asked about, so the app holds on to it
  const revised = (field: keyof CvIntro) =>
    data.textsToChange.includes(field)
      ? presentText(data[field])
      : before[field];
  const intro: CvIntro = {
    ...optionalField("headline", revised("headline")),
    ...optionalField("summary", revised("summary")),
  };
  const texts = { ...intro, sections: [] };
  return {
    intro,
    ...optionalField("notFollowed", presentText(data.notFollowed)),
    warnings: [
      ...factCheck(texts, profile, new Date(now)),
      ...styleCheck(texts, profile),
    ],
    usage,
    attempts,
  };
}
