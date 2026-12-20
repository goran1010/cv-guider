import { describe, expect, it } from "vitest";
import { issuePaths } from "../testing/issues.ts";
import { aiSettingsSchema } from "./ai-settings.ts";

const settings = {
  provider: "gemini",
  apiKey: "test-key-not-real",
  model: "a-model-name",
  remember: false,
};

describe("aiSettingsSchema", () => {
  it("accepts valid settings", () => {
    expect(issuePaths(aiSettingsSchema, settings)).toEqual([]);
  });

  it.each([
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
