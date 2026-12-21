import type { AiProvider } from "../schemas/aiSettings.ts";
import type { Guideline } from "../schemas/guideline.ts";
import type { CvPreferences } from "../schemas/preferences.ts";
import type { Profile } from "../schemas/profile.ts";
import { GENERATE_SYSTEM_PROMPT } from "./prompts/generate.ts";
import { PROPOSE_APPROACH_SYSTEM_PROMPT } from "./prompts/proposeApproach.ts";
import { PROVIDERS } from "./providers.ts";
import { guidelinesBlock, profileBlock } from "./tasks/blocks.ts";

// real runs on English profiles came to 3.8
const CHARACTERS_PER_TOKEN = 4;
// what Groq adds to a request for the reply it expects: 1,000 to 2,000 in its refusals
const REPLY_TOKENS = 2_000;
// in characters; few job descriptions are longer
const USUAL_JOB_DESCRIPTION = 4_000;

const ADVICE = {
  jobDescription: "The job description takes up the most: shorten it.",
  customInstructions: "The instructions take up the most: shorten them.",
  guidelines:
    "The guidelines take up the most: turn off the ones that matter least.",
  profile:
    "Your info takes up the most: shorten its longest descriptions and highlights.",
};

type InputPart = keyof typeof ADVICE;

interface InputIssue {
  tokens: number;
  limit: number;
  largest: InputPart;
  // written to be shown to the user as it is
  message: string;
}

interface CvInput {
  profile: Profile;
  guidelines: readonly Guideline[];
  preferences: CvPreferences;
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARACTERS_PER_TOKEN);
}

function about(value: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(value / 100) * 100);
}

function promptTokens(): number {
  return Math.max(
    estimateTokens(GENERATE_SYSTEM_PROMPT),
    estimateTokens(PROPOSE_APPROACH_SYSTEM_PROMPT),
  );
}

// Checks the input that planning and writing a CV share against what the provider's free
// plan takes in a minute. It's an estimate, and a paid plan takes more, so it's something
// to warn about rather than a reason to refuse.
function inputIssue(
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
  let tokens = promptTokens();
  for (const part of Object.values(parts)) tokens += part;
  const limit = freeTokensPerMinute - REPLY_TOKENS;
  if (tokens <= limit) return null;

  let largest: InputPart = "jobDescription";
  for (const part of Object.keys(parts) as InputPart[]) {
    if (parts[part] > parts[largest]) largest = part;
  }
  return {
    tokens,
    limit,
    largest,
    message: `This CV's input is about ${about(tokens)} tokens, and ${name}'s free plan takes about ${about(limit)} at a time. ${ADVICE[largest]}`,
  };
}

// The same limit seen from the advice, before there's a CV: whether the guidelines leave
// room for a job description. Says nothing when it's the profile that's long.
function guidelinesIssue(
  provider: AiProvider,
  { profile, guidelines }: Pick<CvInput, "profile" | "guidelines">,
): string | null {
  const { name, freeTokensPerMinute } = PROVIDERS[provider];
  if (freeTokensPerMinute === undefined) return null;

  const advice = estimateTokens(guidelinesBlock(guidelines));
  const info = estimateTokens(profileBlock(profile));
  const left =
    freeTokensPerMinute - REPLY_TOKENS - promptTokens() - advice - info;
  const room = left * CHARACTERS_PER_TOKEN;
  if (room >= USUAL_JOB_DESCRIPTION || info > advice) return null;

  const problem =
    room < 100
      ? `The guidelines that are on and your info are more than ${name}'s free plan takes at a time.`
      : `With the guidelines that are on, ${name}'s free plan has room for a job description of about ${about(room)} characters. Many are longer.`;
  return `${problem} Turn off the guidelines that matter least to you.`;
}

// In characters, two to three full pages. Groq counts the reply it expects to a request,
// up to 3,400 tokens after long ones, so a CV of 7,000 always fits and one of 10,000 was
// refused.
const CV_AT_ONCE = 7_000;

// The same limit for reading a CV somebody has already.
function cvTextIssue(provider: AiProvider, text: string): string | null {
  const { name, freeTokensPerMinute } = PROVIDERS[provider];
  if (freeTokensPerMinute === undefined || text.length <= CV_AT_ONCE) {
    return null;
  }
  return `This CV has about ${about(text.length)} characters, and ${name}'s free plan takes about ${about(CV_AT_ONCE)} at a time. Import it in parts, or use Gemini for this.`;
}

export { cvTextIssue, guidelinesIssue, inputIssue };
export type { CvInput, InputIssue, InputPart };
