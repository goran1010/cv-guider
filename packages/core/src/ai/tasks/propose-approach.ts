import type { CvApproach } from "../../schemas/approach.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import {
  proposeApproachSchemaFor,
  withNamesForIds,
  withoutAgreements,
} from "../known-ids.ts";
import { fromProposeApproachWire } from "../map.ts";
import { PROPOSE_APPROACH_SYSTEM_PROMPT } from "../prompts/propose-approach.ts";
import { guidelinesBlock, preferencesBlocks, profileBlock } from "./blocks.ts";

export interface ProposeApproachInput {
  profile: Profile;
  // only enabled guidelines are sent
  guidelines: readonly Guideline[];
  preferences: CvPreferences;
}

export interface ProposeApproachOptions {
  signal?: AbortSignal;
  now?: string;
}

export interface ProposeApproachResult {
  approach: CvApproach;
  usage: TokenUsage;
  attempts: number;
}

export function proposeApproachUserMessage(
  { profile, guidelines, preferences }: ProposeApproachInput,
  now?: Date,
): string {
  return [
    "Propose an approach for this CV.",
    ...preferencesBlocks(preferences),
    guidelinesBlock(guidelines),
    profileBlock(profile, now),
  ].join("\n\n");
}

export async function proposeApproach(
  client: LlmClient,
  input: ProposeApproachInput,
  { signal, now = new Date().toISOString() }: ProposeApproachOptions = {},
): Promise<ProposeApproachResult> {
  const { data, usage, attempts } = await client.completeJson({
    task: "proposeApproach",
    system: PROPOSE_APPROACH_SYSTEM_PROMPT,
    user: proposeApproachUserMessage(input, new Date(now)),
    schema: proposeApproachSchemaFor(input),
    ...(signal === undefined ? {} : { signal }),
  });
  const wire = withNamesForIds(
    withoutAgreements(data, input.preferences),
    input,
  );
  return {
    approach: fromProposeApproachWire(wire, now),
    usage,
    attempts,
  };
}
