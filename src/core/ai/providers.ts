import type { AiProvider } from "../schemas/aiSettings.ts";

type OutputMode = "json_schema" | "json_object";

const REASONING_EFFORTS = ["low", "medium", "high"] as const;
type ReasoningEffort = (typeof REASONING_EFFORTS)[number];

interface ModelSettings {
  mode: OutputMode;
  // the model's own default when left out
  reasoningEffort?: ReasoningEffort;
  // reasoning included; the provider's own cap when left out
  maxOutputTokens?: number;
}

interface ProviderPreset {
  name: string;
  baseUrl: string;
  defaultModel: string;
  // has its own quota, for when the default is overloaded or used up
  fallbackModel: string;
  // per model on the free plan, when it's low enough to get in the way
  freeTokensPerMinute?: number;
  // for models not listed in models
  otherModels: ModelSettings;
  models: Readonly<Partial<Record<string, ModelSettings>>>;
}

// Groq cuts gpt-oss replies at about 2,000 tokens, reasoning included. With a schema to
// satisfy, a model near the cap closes the JSON early: a valid CV with half of it missing
const GPT_OSS: ModelSettings = {
  mode: "json_schema",
  reasoningEffort: "low",
  maxOutputTokens: 4096,
};

const PROVIDERS: Readonly<Record<AiProvider, ProviderPreset>> = {
  groq: {
    name: "Groq",
    baseUrl: "https://api.groq.com/openai/v1/",
    defaultModel: "openai/gpt-oss-120b",
    fallbackModel: "qwen/qwen3.8-27b",
    freeTokensPerMinute: 8_000,
    // json_schema needs a model that decodes against one; qwen can, but then never sees
    // the field descriptions, and does better with the schema in its prompt
    otherModels: { mode: "json_object" },
    models: {
      "openai/gpt-oss-20b": GPT_OSS,
      "openai/gpt-oss-120b": GPT_OSS,
      "qwen/qwen3.8-27b": { mode: "json_object" },
      "meta-models/muse-spark-open": { mode: "json_schema" },
    },
  },
  gemini: {
    name: "Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    // 3.6 Flash finds more in an article, but the free plan gives it 20 requests a day and
    // a reply can take minutes
    defaultModel: "gemini-3.1-flash-lite",
    fallbackModel: "gemini-3.6-flash",
    otherModels: { mode: "json_schema" },
    models: {
      "gemini-3.6-flash": { mode: "json_schema", reasoningEffort: "low" },
    },
  },
};

function modelSettings(provider: AiProvider, model: string): ModelSettings {
  const { models, otherModels } = PROVIDERS[provider];
  return models[model] ?? otherModels;
}

export { modelSettings, PROVIDERS, REASONING_EFFORTS };
export type { ModelSettings, OutputMode, ProviderPreset, ReasoningEffort };
