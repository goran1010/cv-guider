import { describe, expect, test } from "vitest";
import { LlmError } from "../../../../src/core/ai/errors.ts";
import { analyzeResourceWireSchema } from "../../../../src/core/ai/wire.ts";
import { mockLlmClient } from "../../../../src/core/testing/mockLlmClient.ts";
import { sampleAnalyzeResourceWire } from "../../../../src/core/testing/samples.ts";

const request = {
  task: "analyzeResource",
  system: "Extract CV advice.",
  user: "Keep it to one page.",
  schema: analyzeResourceWireSchema,
};

describe("mockLlmClient", () => {
  test("returns the task's output, validated, and records the request", async () => {
    const client = mockLlmClient({
      analyzeResource: () => sampleAnalyzeResourceWire(),
    });

    expect(await client.completeJson(request)).toEqual({
      data: sampleAnalyzeResourceWire(),
      usage: { inputTokens: 0, outputTokens: 0 },
      attempts: 1,
    });
    expect(client.requests).toEqual([request]);
  });

  test("gives the output function the request", async () => {
    const client = mockLlmClient({
      analyzeResource: ({ user }) =>
        Promise.resolve({ ...sampleAnalyzeResourceWire(), summary: user }),
    });
    const { data } = await client.completeJson(request);

    expect(data.summary).toBe("Keep it to one page.");
  });

  test("rejects output that fails the schema, like the real client", async () => {
    const client = mockLlmClient({
      analyzeResource: () => ({ ...sampleAnalyzeResourceWire(), summary: "" }),
    });

    await expect(client.completeJson(request)).rejects.toMatchObject({
      kind: "invalid-output",
      detail: expect.stringContaining("→ at summary") as string,
    });
  });

  test("passes on an error the output function throws", async () => {
    const rateLimit = new LlmError("rate-limit", "Quota used up");
    const client = mockLlmClient({
      analyzeResource: () => {
        throw rateLimit;
      },
    });

    await expect(client.completeJson(request)).rejects.toBe(rateLimit);
  });

  test("fails clearly for a task without an output", async () => {
    const client = mockLlmClient({});

    await expect(client.completeJson(request)).rejects.toThrow(
      'No mock output for task "analyzeResource"',
    );
  });
});
