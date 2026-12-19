import * as z from "zod";
import type { LlmClient } from "../client.ts";

const replySchema = z.strictObject({ ok: z.boolean() });

// the smallest request that takes the same path as real work, so it also shows
// whether the model exists and can return JSON. Throws an LlmError if it can't
export async function checkKey(
  client: LlmClient,
  { signal }: { signal?: AbortSignal } = {},
): Promise<void> {
  await client.completeJson({
    task: "checkKey",
    system: "This is a connection test.",
    user: "Reply with ok set to true.",
    schema: replySchema,
    ...(signal === undefined ? {} : { signal }),
  });
}
