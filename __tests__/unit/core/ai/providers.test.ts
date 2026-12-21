import { describe, expect, test } from "vitest";
import { AI_PROVIDERS } from "../../../../src/core/schemas/aiSettings.ts";
import { modelSettings, PROVIDERS } from "../../../../src/core/ai/providers.ts";

describe.each(AI_PROVIDERS)("the %s preset", (provider) => {
  test("falls back to another model than its default", () => {
    const { defaultModel, fallbackModel } = PROVIDERS[provider];

    expect(fallbackModel).not.toBe(defaultModel);
  });

  test("has settings for a model it doesn't list", () => {
    expect(modelSettings(provider, "some-new-model")).toEqual(
      PROVIDERS[provider].otherModels,
    );
  });
});

test("gives gpt-oss room for a whole CV", () => {
  expect(modelSettings("groq", PROVIDERS.groq.defaultModel)).toEqual({
    mode: "json_schema",
    reasoningEffort: "low",
    maxOutputTokens: 4096,
  });
});
