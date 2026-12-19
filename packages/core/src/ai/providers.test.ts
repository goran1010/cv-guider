import { describe, expect, it } from "vitest";
import { AI_PROVIDERS } from "../schemas/ai-settings.ts";
import { modelSettings, PROVIDERS } from "./providers.ts";

describe.each(AI_PROVIDERS)("the %s preset", (provider) => {
  it("falls back to another model than its default", () => {
    const { defaultModel, fallbackModel } = PROVIDERS[provider];

    expect(fallbackModel).not.toBe(defaultModel);
  });

  it("has settings for a model it doesn't list", () => {
    expect(modelSettings(provider, "some-new-model")).toEqual(
      PROVIDERS[provider].otherModels,
    );
  });
});

it("gives gpt-oss room for a whole CV", () => {
  expect(modelSettings("groq", PROVIDERS.groq.defaultModel)).toEqual({
    mode: "json_schema",
    reasoningEffort: "low",
    maxOutputTokens: 4096,
  });
});
