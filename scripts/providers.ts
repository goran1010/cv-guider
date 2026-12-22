import {
  AI_PROVIDERS,
  type AiProvider,
  type OutputMode,
} from "../src/core/index.ts";

const KEY_VARIABLES: Record<AiProvider, string> = {
  groq: "GROQ_API_KEY",
  gemini: "GEMINI_API_KEY",
};

const MODES: OutputMode[] = ["json_schema", "json_object"];

interface Candidate {
  provider: AiProvider;
  model: string;
}

function isProvider(value: string): value is AiProvider {
  return (AI_PROVIDERS as readonly string[]).includes(value);
}

function isMode(value: string): value is OutputMode {
  return (MODES as string[]).includes(value);
}

function parseMode(value: string | undefined): OutputMode | undefined {
  if (value === undefined) return undefined;
  if (!isMode(value)) {
    throw new Error(`--mode must be one of ${MODES.join(", ")}`);
  }
  return value;
}

function parseCandidates(args: string[]): Candidate[] {
  return args.map((candidate) => {
    const [provider = "", ...rest] = candidate.split(":");
    if (!isProvider(provider) || rest.length === 0) {
      throw new Error(`Expected provider:model, got "${candidate}"`);
    }
    return { provider, model: rest.join(":") };
  });
}

function keyFor(provider: AiProvider): string | undefined {
  const key = process.env[KEY_VARIABLES[provider]]?.trim();
  return key === "" ? undefined : key;
}

function redact(text: string, apiKey: string): string {
  return text.replaceAll(apiKey, "[API key]");
}

export { KEY_VARIABLES, keyFor, MODES, parseCandidates, parseMode, redact };
export type { Candidate };
