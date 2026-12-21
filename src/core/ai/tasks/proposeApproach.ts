import type { CvApproach } from "../../schemas/approach.ts";
import type { Guideline } from "../../schemas/guideline.ts";
import type { CvPreferences } from "../../schemas/preferences.ts";
import type { Profile } from "../../schemas/profile.ts";
import type { LlmClient, TokenUsage } from "../client.ts";
import {
  proposeApproachSchemaFor,
  withNamesForIds,
  withoutAgreements,
} from "../knownIds.ts";
import { fromProposeApproachWire } from "../map.ts";
import { PROPOSE_APPROACH_SYSTEM_PROMPT } from "../prompts/proposeApproach.ts";
import { guidelinesBlock, preferencesBlocks, profileBlock } from "./blocks.ts";

interface ProposeApproachInput {
  profile: Profile;
  // only enabled guidelines are sent
  guidelines: readonly Guideline[];
  preferences: CvPreferences;
}

interface ProposeApproachOptions {
  signal?: AbortSignal | undefined;
  now?: string | undefined;
}

interface ProposeApproachResult {
  approach: CvApproach;
  usage: TokenUsage;
  attempts: number;
}

function proposeApproachUserMessage(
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

async function proposeApproach(
  client: LlmClient,
  input: ProposeApproachInput,
  { signal, now = new Date().toISOString() }: ProposeApproachOptions = {},
): Promise<ProposeApproachResult> {
  const { data, usage, attempts } = await client.completeJson({
    task: "proposeApproach",
    system: PROPOSE_APPROACH_SYSTEM_PROMPT,
    user: proposeApproachUserMessage(input, new Date(now)),
    schema: proposeApproachSchemaFor(input),
    signal,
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

export { proposeApproach, proposeApproachUserMessage };
export type {
  ProposeApproachInput,
  ProposeApproachOptions,
  ProposeApproachResult,
};
