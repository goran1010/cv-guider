import { describe, expect, test } from "vitest";
import { mockLlmClient } from "../../../../../src/core/testing/mockLlmClient.ts";
import { checkKey } from "../../../../../src/core/ai/tasks/checkKey.ts";

describe("checkKey", () => {
  test("makes one small request", async () => {
    const client = mockLlmClient({ checkKey: () => ({ ok: true }) });

    await checkKey(client);

    expect(client.requests).toHaveLength(1);
  });

  test("fails when the model can't return the JSON it's asked for", async () => {
    const client = mockLlmClient({ checkKey: () => "Sure, all good!" });

    await expect(checkKey(client)).rejects.toMatchObject({
      name: "LlmError",
      kind: "invalid-output",
    });
  });
});
