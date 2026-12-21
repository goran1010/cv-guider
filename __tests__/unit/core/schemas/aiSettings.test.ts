import { describe, expect, test } from "vitest";
import { issuePaths } from "../../../../src/core/testing/issues.ts";
import { aiSettingsSchema } from "../../../../src/core/schemas/aiSettings.ts";

const settings = {
  provider: "gemini",
  apiKey: "test-key-not-real",
  model: "a-model-name",
  remember: false,
};

describe("aiSettingsSchema", () => {
  test("accepts valid settings", () => {
    expect(issuePaths(aiSettingsSchema, settings)).toEqual([]);
  });

  test.each([
    [
      "a key pasted with a trailing line break",
      { apiKey: "test-key\n" },
      "apiKey",
    ],
    ["a key with a space in it", { apiKey: "test key" }, "apiKey"],
    ["an empty key", { apiKey: "" }, "apiKey"],
    ["an unsupported provider", { provider: "openai" }, "provider"],
    ["a blank model", { model: " " }, "model"],
  ])("rejects %s", (_case, change, path) => {
    expect(issuePaths(aiSettingsSchema, { ...settings, ...change })).toEqual([
      path,
    ]);
  });
});
