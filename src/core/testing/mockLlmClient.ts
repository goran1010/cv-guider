import * as z from "zod";
import type { JsonCompletion, JsonRequest, LlmClient } from "../ai/client.ts";
import { LlmError } from "../ai/errors.ts";

type MockOutput = (request: JsonRequest<unknown>) => unknown;

interface MockLlmClient extends LlmClient {
  requests: JsonRequest<unknown>[];
}

// outputs go through the request's schema, as with the real client
function mockLlmClient(
  outputs: Partial<Record<string, MockOutput>>,
): MockLlmClient {
  const requests: JsonRequest<unknown>[] = [];
  return {
    requests,
    async completeJson<T>(request: JsonRequest<T>): Promise<JsonCompletion<T>> {
      requests.push(request);
      const output = outputs[request.task];
      if (output === undefined) {
        throw new Error(`No mock output for task "${request.task}"`);
      }
      const result = request.schema.safeParse(await output(request));
      if (!result.success) {
        throw new LlmError(
          "invalid-output",
          `The mock output for "${request.task}" doesn't match its schema.`,
          { detail: z.prettifyError(result.error) },
        );
      }
      return {
        data: result.data,
        usage: { inputTokens: 0, outputTokens: 0 },
        attempts: 1,
      };
    },
  };
}

export { mockLlmClient };
export type { MockLlmClient, MockOutput };
