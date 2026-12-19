import { describe, expect, it } from "vitest";
import { mockLlmClient } from "../../testing/mock-llm-client.ts";
import { checkKey } from "./check-key.ts";

describe("checkKey", () => {
  it("makes one small request", async () => {
    const client = mockLlmClient({ checkKey: () => ({ ok: true }) });

    await checkKey(client);

    expect(client.requests).toHaveLength(1);
  });

  it("fails when the model can't return the JSON it's asked for", async () => {
    const client = mockLlmClient({ checkKey: () => "Sure, all good!" });

    await expect(checkKey(client)).rejects.toMatchObject({
      name: "LlmError",
      kind: "invalid-output",
    });
  });
});
