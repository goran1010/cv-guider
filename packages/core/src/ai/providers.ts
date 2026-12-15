import type { AiProvider } from "../schemas/ai-settings.ts";

export type OutputMode = "json_schema" | "json_object";

export interface ProviderPreset {
  name: string;
  baseUrl: string;
  defaultMode: OutputMode;
  modes: Readonly<Partial<Record<string, OutputMode>>>;
}

export const PROVIDERS: Readonly<Record<AiProvider, ProviderPreset>> = {
  groq: {
    name: "Groq",
    baseUrl: "https://api.groq.com/openai/v1/",
    // only these models decode against a schema; the rest get it in the prompt
    defaultMode: "json_object",
    modes: {
      "openai/gpt-oss-20b": "json_schema",
      "openai/gpt-oss-120b": "json_schema",
      "qwen/qwen3.8-27b": "json_schema",
      "meta-models/muse-spark-open": "json_schema",
    },
  },
  gemini: {
    name: "Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    defaultMode: "json_schema",
    modes: {},
  },
};

export function outputMode(provider: AiProvider, model: string): OutputMode {
  const preset = PROVIDERS[provider];
  return preset.modes[model] ?? preset.defaultMode;
}
