import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import * as z from "zod";
import { textSchema } from "../../../../src/core/schemas/common.ts";
import {
  createLlmClient,
  type LlmClientOptions,
} from "../../../../src/core/ai/client.ts";
import { LlmError } from "../../../../src/core/ai/errors.ts";
import { toStructuredOutputSchema } from "../../../../src/core/ai/jsonSchema.ts";

const API_KEY = "test-key-7f3a9c";

const schema = z.strictObject({
  title: textSchema,
  tags: z.array(z.enum(["short", "clear"])),
});

const request = {
  task: "summarize",
  system: "You summarize CV advice.",
  user: "Keep it to one page.",
  schema,
};

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function completion(content: string, inputTokens = 100, outputTokens = 20) {
  return jsonResponse({
    choices: [{ message: { role: "assistant", content } }],
    usage: { prompt_tokens: inputTokens, completion_tokens: outputTokens },
  });
}

const VALID = JSON.stringify({ title: "One page", tags: ["short"] });

interface SentRequest {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

function stubFetch(...replies: (Response | Error)[]) {
  const sent: SentRequest[] = [];
  function fetch(
    input: string | URL | Request,
    init: RequestInit = {},
  ): Promise<Response> {
    sent.push({
      url: input instanceof Request ? input.url : String(input),
      headers: init.headers as Record<string, string>,
      body: JSON.parse(init.body as string) as Record<string, unknown>,
    });
    const reply = replies.shift();
    if (reply === undefined) {
      return Promise.reject(new Error("No reply stubbed for this request"));
    }
    if (reply instanceof Error) return Promise.reject(reply);
    return Promise.resolve(reply);
  }
  return { fetch, sent };
}

function client(
  fetch: typeof globalThis.fetch,
  options: Partial<LlmClientOptions> = {},
) {
  return createLlmClient({
    provider: "gemini",
    apiKey: API_KEY,
    model: "gemini-test",
    fetch,
    ...options,
  });
}

function sentAt(sent: SentRequest[], index: number): SentRequest {
  const found = sent[index];
  if (!found) throw new Error(`No request ${String(index)} was sent`);
  return found;
}

describe("completeJson", () => {
  test("sends a json_schema request to the provider's chat completions endpoint", async () => {
    const { fetch, sent } = stubFetch(completion(VALID));
    await client(fetch).completeJson({ ...request, temperature: 0.2 });

    expect(sent).toEqual([
      {
        url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          "Content-Type": "application/json",
        },
        body: {
          model: "gemini-test",
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "summarize",
              strict: true,
              schema: toStructuredOutputSchema(schema),
            },
          },
          temperature: 0.2,
          messages: [
            { role: "system", content: request.system },
            { role: "user", content: request.user },
          ],
        },
      },
    ]);
  });

  test("leaves temperature to the provider unless given", async () => {
    const { fetch, sent } = stubFetch(completion(VALID));
    await client(fetch).completeJson(request);

    expect(sentAt(sent, 0).body).not.toHaveProperty("temperature");
  });

  test("puts the schema in the system prompt for json_object models", async () => {
    const { fetch, sent } = stubFetch(completion(VALID));
    await client(fetch, {
      provider: "groq",
      model: "llama-test",
    }).completeJson(request);

    const { url, body } = sentAt(sent, 0);
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(body["response_format"]).toEqual({ type: "json_object" });
    const [system, user] = body["messages"] as { content: string }[];
    expect(system?.content).toMatch(
      /^You summarize CV advice\.\n\nReply with one JSON object/,
    );
    expect(
      system?.content.endsWith(
        JSON.stringify(toStructuredOutputSchema(schema)),
      ),
    ).toBe(true);
    expect(user?.content).toBe(request.user);
  });

  test("uses json_schema for Groq models that support it", async () => {
    const { fetch, sent } = stubFetch(completion(VALID));
    await client(fetch, {
      provider: "groq",
      model: "openai/gpt-oss-20b",
    }).completeJson(request);

    expect(sentAt(sent, 0).body["response_format"]).toMatchObject({
      type: "json_schema",
    });
  });

  test("sends a reasoning effort and a reply cap only when set", async () => {
    const { fetch, sent } = stubFetch(completion(VALID), completion(VALID));
    await client(fetch).completeJson(request);
    await client(fetch, {
      settings: { reasoningEffort: "low", maxOutputTokens: 4096 },
    }).completeJson(request);

    expect(sentAt(sent, 0).body).not.toHaveProperty("reasoning_effort");
    expect(sentAt(sent, 0).body).not.toHaveProperty("max_completion_tokens");
    expect(sentAt(sent, 1).body).toMatchObject({
      reasoning_effort: "low",
      max_completion_tokens: 4096,
    });
  });

  test("lets settings override the preset", async () => {
    const { fetch, sent } = stubFetch(completion(VALID));
    await client(fetch, { settings: { mode: "json_object" } }).completeJson(
      request,
    );

    expect(sentAt(sent, 0).body["response_format"]).toEqual({
      type: "json_object",
    });
  });

  test("turns special hyphens and spaces in a reply into typed ones", async () => {
    const { fetch } = stubFetch(
      completion(
        '{"title":"Open\\u2011source, part\u2011time, 8\u202f000 downloads, 2019 \u2013 2021","tags":[]}',
      ),
    );

    const { data } = await client(fetch).completeJson(request);
    expect(data.title).toBe(
      "Open-source, part-time, 8 000 downloads, 2019 \u2013 2021",
    );
  });

  test("returns the parsed data with token usage and the attempt count", async () => {
    const { fetch } = stubFetch(completion(VALID, 120, 30));

    expect(await client(fetch).completeJson(request)).toEqual({
      data: { title: "One page", tags: ["short"] },
      usage: { inputTokens: 120, outputTokens: 30 },
      attempts: 1,
    });
  });

  test("accepts JSON wrapped in a code fence", async () => {
    const { fetch } = stubFetch(completion(`\`\`\`json\n${VALID}\n\`\`\``));
    const { data } = await client(fetch).completeJson(request);

    expect(data.title).toBe("One page");
  });
});

describe("completeJson retry", () => {
  const INVALID = JSON.stringify({ title: " ", tags: ["long"] });

  test("feeds validation errors back once and returns the corrected reply", async () => {
    const { fetch, sent } = stubFetch(
      completion(INVALID, 100, 20),
      completion(VALID, 150, 25),
    );
    const result = await client(fetch).completeJson(request);

    expect(result.attempts).toBe(2);
    expect(result.usage).toEqual({ inputTokens: 250, outputTokens: 45 });
    const messages = sentAt(sent, 1).body["messages"];
    expect(messages).toEqual([
      { role: "system", content: request.system },
      { role: "user", content: request.user },
      { role: "assistant", content: INVALID },
      {
        role: "user",
        content: expect.stringContaining(
          "That reply can't be used: it doesn't match the required format:",
        ) as string,
      },
    ]);
    const feedback = JSON.stringify(messages);
    expect(feedback).toContain("Must not be blank");
    expect(feedback).toContain("→ at title");
    expect(feedback).toContain("→ at tags[0]");
  });

  test("asks again when the reply isn't JSON", async () => {
    const { fetch, sent } = stubFetch(
      completion("Here is your summary!"),
      completion(VALID),
    );
    await client(fetch).completeJson(request);

    expect(JSON.stringify(sentAt(sent, 1).body["messages"])).toContain(
      "it isn't valid JSON.",
    );
  });

  test("gives up after the second unusable reply", async () => {
    const { fetch, sent } = stubFetch(completion(INVALID), completion(INVALID));

    await expect(client(fetch).completeJson(request)).rejects.toMatchObject({
      kind: "invalid-output",
      message:
        "Gemini's reply didn't have the expected shape, even after a retry.",
      detail: expect.stringContaining("Must not be blank") as string,
    });
    expect(sent).toHaveLength(2);
  });

  describe("when Groq refuses its own reply", () => {
    const message = "Generated JSON does not match the expected schema.";
    function refusal(more: Record<string, string>): Response {
      return jsonResponse(
        { error: { message, code: "json_validate_failed", ...more } },
        { status: 400 },
      );
    }
    const groq = { provider: "groq", model: "openai/gpt-oss-20b" } as const;

    test("sends the refused reply back with the reason", async () => {
      const { fetch, sent } = stubFetch(
        refusal({ failed_generation: '{"title":1}' }),
        completion(VALID),
      );
      const result = await client(fetch, groq).completeJson(request);

      expect(result.attempts).toBe(2);
      expect(sentAt(sent, 1).body["messages"]).toEqual([
        ...(sentAt(sent, 0).body["messages"] as unknown[]),
        { role: "assistant", content: '{"title":1}' },
        {
          role: "user",
          content: expect.stringContaining(message) as string,
        },
      ]);
    });

    test("asks again as before when the refused reply isn't included", async () => {
      const { fetch, sent } = stubFetch(refusal({}), completion(VALID));
      const result = await client(fetch, groq).completeJson(request);

      expect(result.attempts).toBe(2);
      expect(sentAt(sent, 1).body).toEqual(sentAt(sent, 0).body);
    });
  });
});

describe("completeJson errors", () => {
  test("doesn't take a reply that was cut off for a whole one", async () => {
    const atTheCap = stubFetch(completion(VALID, 100, 1_000));
    const saysSo = stubFetch(
      jsonResponse({
        choices: [{ message: { content: VALID }, finish_reason: "length" }],
      }),
    );
    const error = {
      kind: "too-large",
      message: "The answer got too long for gemini-test and was cut off.",
    };

    await expect(
      client(atTheCap.fetch, {
        settings: { mode: "json_schema", maxOutputTokens: 1_000 },
      }).completeJson(request),
    ).rejects.toMatchObject(error);
    await expect(
      client(saysSo.fetch).completeJson(request),
    ).rejects.toMatchObject(error);
  });

  describe("what turns into an LlmError", () => {
    async function errorFrom(reply: Response | Error): Promise<LlmError> {
      const { fetch } = stubFetch(reply);
      try {
        await client(fetch).completeJson(request);
      } catch (error) {
        if (error instanceof LlmError) return error;
        throw error;
      }
      throw new Error("The request didn't fail");
    }

    test("a 401", async () => {
      const reply = jsonResponse(
        { error: { message: "Invalid API Key" } },
        { status: 401 },
      );

      expect(await errorFrom(reply)).toMatchObject({
        kind: "auth",
        status: 401,
      });
    });

    test("Gemini's 400 for a bad key", async () => {
      const reply = jsonResponse(
        [
          {
            error: {
              code: 400,
              message: "Please pass a valid API key",
              status: "INVALID_ARGUMENT",
            },
          },
        ],
        { status: 400 },
      );

      expect(await errorFrom(reply)).toMatchObject({
        kind: "auth",
        status: 400,
      });
    });

    test("a 429 with Retry-After", async () => {
      const reply = jsonResponse(
        { error: { message: "Rate limit reached" } },
        { status: 429, headers: { "Retry-After": "30" } },
      );

      expect(await errorFrom(reply)).toMatchObject({
        kind: "rate-limit",
        retryAfterSeconds: 30,
        message:
          "Gemini's rate limit or daily quota is used up. Try again in 30 seconds.",
      });
    });

    test("Gemini's 429, with the wait in its message", async () => {
      const reply = jsonResponse(
        [
          {
            error: {
              code: 429,
              message:
                "You exceeded your current quota. Please retry in 17h26m1.35s.",
            },
          },
        ],
        { status: 429 },
      );

      expect(await errorFrom(reply)).toMatchObject({
        kind: "rate-limit",
        retryAfterSeconds: 62_762,
        message:
          "Gemini's rate limit or daily quota is used up. Try again in about 17 hours.",
      });
    });

    test("a 429 with a wait of minutes", async () => {
      const reply = jsonResponse(
        { error: { message: "Rate limit reached" } },
        { status: 429, headers: { "Retry-After": "610" } },
      );

      expect(await errorFrom(reply)).toMatchObject({
        kind: "rate-limit",
        message:
          "Gemini's rate limit or daily quota is used up. Try again in 11 minutes.",
      });
    });

    test("a 429 that doesn't say how long", async () => {
      const reply = jsonResponse(
        { error: { message: "Slow down" } },
        { status: 429 },
      );

      expect(await errorFrom(reply)).toMatchObject({
        kind: "rate-limit",
        retryAfterSeconds: undefined,
        message:
          "Gemini's rate limit or daily quota is used up. Try again later.",
      });
    });

    test("a 413", async () => {
      const reply = jsonResponse(
        { error: { message: "Request too large for model" } },
        { status: 413 },
      );

      expect(await errorFrom(reply)).toMatchObject({
        kind: "too-large",
        status: 413,
      });
    });

    test("a request that's over the model's limit for a minute", async () => {
      const reply = jsonResponse(
        {
          error: {
            message:
              "Request too large for model `qwen` on output tokens per minute: Limit 1000, Requested 1261.",
          },
        },
        { status: 429 },
      );

      expect(await errorFrom(reply)).toMatchObject({
        kind: "too-large",
        status: 429,
      });
    });

    test("a 404 for an unknown model", async () => {
      const reply = jsonResponse(
        { error: { message: "models/gemini-nope is not found" } },
        { status: 404 },
      );

      expect(await errorFrom(reply)).toMatchObject({
        kind: "bad-request",
        message: "Gemini rejected the request: models/gemini-nope is not found",
      });
    });

    test("a 503", async () => {
      const reply = new Response("Service Unavailable", { status: 503 });

      expect(await errorFrom(reply)).toMatchObject({
        kind: "provider",
        status: 503,
        detail: "Service Unavailable",
      });
    });

    test("a response that isn't a chat completion", async () => {
      const reply = jsonResponse({ hello: "world" });

      expect(await errorFrom(reply)).toMatchObject({ kind: "provider" });
    });

    test("a failed connection", async () => {
      const reply = new TypeError("fetch failed");

      expect(await errorFrom(reply)).toMatchObject({ kind: "network" });
    });
  });

  describe("when a rate limit passes soon", () => {
    function limited(seconds: number): Response {
      return jsonResponse(
        { error: { message: "Rate limit reached" } },
        { status: 429, headers: { "Retry-After": String(seconds) } },
      );
    }

    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    test("waits and carries on, if it may", async () => {
      const { fetch, sent } = stubFetch(limited(20), completion(VALID));
      const onWait = vi.fn();
      const promise = client(fetch, {
        maxWaitSeconds: 60,
        onWait,
      }).completeJson(request);

      await vi.advanceTimersByTimeAsync(19_000);
      expect(onWait).toHaveBeenCalledExactlyOnceWith(20);
      expect(sent).toHaveLength(1);

      await vi.advanceTimersByTimeAsync(1_000);
      await expect(promise).resolves.toMatchObject({ attempts: 1 });
      expect(sent).toHaveLength(2);
    });

    test("gives up when the waits add up to too much", async () => {
      const { fetch, sent } = stubFetch(limited(40), limited(40));
      const promise = client(fetch, { maxWaitSeconds: 60 }).completeJson(
        request,
      );
      const failed = expect(promise).rejects.toMatchObject({
        kind: "rate-limit",
        retryAfterSeconds: 40,
      });

      await vi.advanceTimersByTimeAsync(40_000);
      await failed;
      expect(sent).toHaveLength(2);
    });

    test("stops waiting when it's cancelled", async () => {
      const { fetch, sent } = stubFetch(limited(20), completion(VALID));
      const controller = new AbortController();
      const promise = client(fetch, { maxWaitSeconds: 60 }).completeJson({
        ...request,
        signal: controller.signal,
      });
      const failed = expect(promise).rejects.toThrow("Not needed");

      await vi.advanceTimersByTimeAsync(5_000);
      controller.abort(new Error("Not needed"));
      await failed;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(sent).toHaveLength(1);
    });
  });

  test("keeps the key out of error messages and details", async () => {
    const { fetch } = stubFetch(
      jsonResponse(
        { error: { message: `Model not allowed for key ${API_KEY}` } },
        { status: 400 },
      ),
    );
    const error = await client(fetch)
      .completeJson(request)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LlmError);
    const { message, detail } = error as LlmError;
    expect(`${message} ${String(detail)}`).not.toContain(API_KEY);
    expect(message).toContain("[API key]");
  });
});

describe("completeJson cancellation", () => {
  // a fetch that only ever settles by being aborted
  const hangingFetch: typeof globalThis.fetch = (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(init.signal?.reason as Error);
      });
    });

  test("reports a timeout", async () => {
    await expect(
      client(hangingFetch, { timeoutMs: 20 }).completeJson(request),
    ).rejects.toMatchObject({ kind: "timeout" });
  });

  test("passes the caller's abort through instead of wrapping it", async () => {
    const controller = new AbortController();
    const promise = client(hangingFetch).completeJson({
      ...request,
      signal: controller.signal,
    });
    controller.abort();

    await expect(promise).rejects.toMatchObject({ name: "AbortError" });
    await expect(promise).rejects.not.toBeInstanceOf(LlmError);
  });
});
