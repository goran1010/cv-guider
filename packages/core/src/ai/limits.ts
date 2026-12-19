import type { AiProvider } from "../schemas/ai-settings.ts";
import type { Guideline } from "../schemas/guideline.ts";
import type { CvPreferences } from "../schemas/preferences.ts";
import type { Profile } from "../schemas/profile.ts";
import { GENERATE_SYSTEM_PROMPT } from "./prompts/generate.ts";
import { PROPOSE_APPROACH_SYSTEM_PROMPT } from "./prompts/propose-approach.ts";
import { PROVIDERS } from "./providers.ts";
import { guidelinesBlock, profileBlock } from "./tasks/blocks.ts";

// real runs on English profiles came to 3.8
const CHARACTERS_PER_TOKEN = 4;
// what Groq adds to a request for the reply it expects: 1,000 to 2,000 in its refusals
const REPLY_TOKENS = 2_000;

const ADVICE = {
  jobDescription: "The job description takes up the most: shorten it.",
  customInstructions: "The instructions take up the most: shorten them.",
  guidelines:
    "The guidelines take up the most: turn off the ones that matter least.",
  profile:
    "Your profile takes up the most: shorten its longest descriptions and highlights.",
};

export type InputPart = keyof typeof ADVICE;

export interface InputIssue {
  tokens: number;
  limit: number;
  largest: InputPart;
  // written to be shown to the user as it is
  message: string;
}

export interface CvInput {
  profile: Profile;
  guidelines: readonly Guideline[];
  preferences: CvPreferences;
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARACTERS_PER_TOKEN);
}

// Checks the input that planning and writing a CV share against what the provider's free
// plan takes in a minute. It's an estimate, and a paid plan takes more, so it's something
// to warn about rather than a reason to refuse.
export function inputIssue(
  provider: AiProvider,
  { profile, guidelines, preferences }: CvInput,
): InputIssue | null {
  const { name, freeTokensPerMinute } = PROVIDERS[provider];
  if (freeTokensPerMinute === undefined) return null;

  const parts: Record<InputPart, number> = {
    jobDescription: estimateTokens(preferences.jobDescription ?? ""),
    customInstructions: estimateTokens(preferences.customInstructions ?? ""),
    guidelines: estimateTokens(guidelinesBlock(guidelines)),
    profile: estimateTokens(profileBlock(profile)),
  };
  const prompt = Math.max(
    estimateTokens(GENERATE_SYSTEM_PROMPT),
    estimateTokens(PROPOSE_APPROACH_SYSTEM_PROMPT),
  );
  const tokens = Object.values(parts).reduce((sum, part) => sum + part, prompt);
  const limit = freeTokensPerMinute - REPLY_TOKENS;
  if (tokens <= limit) return null;

  const largest = (Object.keys(parts) as InputPart[]).reduce((most, part) =>
    parts[part] > parts[most] ? part : most,
  );
  const about = (value: number) =>
    new Intl.NumberFormat("en-US").format(Math.round(value / 100) * 100);
  return {
    tokens,
    limit,
    largest,
    message: `This CV's input is about ${about(tokens)} tokens, and ${name}'s free plan takes about ${about(limit)} at a time. ${ADVICE[largest]}`,
  };
}
