import * as z from "zod";
import type { AiProvider } from "../schemas/aiSettings.ts";
import { LlmError, type LlmErrorDetails, type LlmErrorKind } from "./errors.ts";
import { toStructuredOutputSchema, type JsonSchema } from "./jsonSchema.ts";
import { modelSettings, PROVIDERS, type ModelSettings } from "./providers.ts";

interface JsonRequest<T> {
  // also names the schema in json_schema mode
  task: string;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  temperature?: number | undefined;
  signal?: AbortSignal | undefined;
}

interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

interface JsonCompletion<T> {
  data: T;
  usage: TokenUsage;
  attempts: number;
}

interface LlmClient {
  completeJson<T>(request: JsonRequest<T>): Promise<JsonCompletion<T>>;
}

interface LlmClientOptions {
  provider: AiProvider;
  apiKey: string;
  model: string;
  // overrides the preset's settings for this model, to compare them
  settings?: Partial<ModelSettings>;
  fetch?: typeof fetch;
  timeoutMs?: number;
  // how long one call may wait, in all, for a rate limit to pass; by default it doesn't
  maxWaitSeconds?: number;
  onWait?: (seconds: number) => void;
}

// thinking models can take a while on a long draft
const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_ATTEMPTS = 2;

interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

type Reply =
  | { ok: true; content: string; usage: TokenUsage }
  // the provider checked its own output against the schema and refused it
  | { ok: false; content: string; problem: string };

const completionSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({ content: z.string().nullish() }),
        finish_reason: z.string().nullish(),
      }),
    )
    .min(1),
  usage: z
    .object({ prompt_tokens: z.number(), completion_tokens: z.number() })
    .nullish(),
});

const providerErrorSchema = z.object({
  error: z.object({
    message: z.string().optional(),
    code: z.union([z.string(), z.number()]).nullish(),
    failed_generation: z.string().nullish(),
  }),
});

const CODE_FENCE = /^\s*```(?:json)?\s*\n([\s\S]*?)\n\s*```\s*$/;

interface ProviderError {
  message: string;
  code?: unknown;
  // what the model wrote, when the provider refused it for not matching the schema
  refusedReply?: string | undefined;
}

function providerError(text: string): ProviderError {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { message: text.slice(0, 300) || "No details given" };
  }
  // Gemini wraps its errors in an array
  const parsed = providerErrorSchema.safeParse(
    Array.isArray(json) ? json[0] : json,
  );
  if (!parsed.success) return { message: text.slice(0, 300) };
  const { message, code, failed_generation } = parsed.data.error;
  return {
    message: message ?? "No details given",
    code,
    refusedReply: failed_generation ?? undefined,
  };
}

// Gemini gives the wait only in its message, as in "Please retry in 17h26m1.35s."
const RETRY_IN =
  /retry in (?:(?<hours>\d+)h)?(?:(?<minutes>\d+)m)?(?:(?<seconds>\d+(?:\.\d+)?)s)?/i;

function retryAfterSeconds(
  response: Response,
  message: string,
): number | undefined {
  const fromHeader = Number(response.headers.get("retry-after"));
  const {
    hours = "0",
    minutes = "0",
    seconds: rest = "0",
  } = RETRY_IN.exec(message)?.groups ?? {};
  const seconds =
    fromHeader || Number(hours) * 3600 + Number(minutes) * 60 + Number(rest);
  if (!Number.isFinite(seconds) || seconds <= 0) return undefined;
  return Math.ceil(seconds);
}

function sleep(seconds: number, signal: AbortSignal | undefined) {
  return new Promise<void>((resolve, reject) => {
    function stop() {
      clearTimeout(timer);
      reject(signal?.reason as Error);
    }
    function done() {
      signal?.removeEventListener("abort", stop);
      resolve();
    }
    const timer = setTimeout(done, seconds * 1000);
    signal?.addEventListener("abort", stop, { once: true });
  });
}

function waitInWords(seconds: number): string {
  if (seconds < 120) return `${String(seconds)} seconds`;
  const minutes = Math.ceil(seconds / 60);
  return minutes < 120
    ? `${String(minutes)} minutes`
    : `about ${String(Math.round(minutes / 60))} hours`;
}

function schemaInstructions(jsonSchema: JsonSchema): string {
  return [
    "Reply with one JSON object that matches this JSON Schema. Include every property, using null where the schema allows it instead of leaving the property out.",
    JSON.stringify(jsonSchema),
  ].join("\n\n");
}

// gpt-oss writes "open\u2011source" with a hyphen that search and applicant tracking
// systems don't match with a typed one, and spaces of the same sort
function plainCharacters(text: string): string {
  return text
    .replaceAll(/[\u2010\u2011]/g, "-")
    .replaceAll(/[\u00a0\u2007\u2009\u202f]/g, " ");
}

function parseReply<T>(
  content: string,
  schema: z.ZodType<T>,
): { success: true; data: T } | { success: false; problem: string } {
  let json: unknown;
  try {
    json = JSON.parse(
      CODE_FENCE.exec(content)?.[1] ?? content,
      (_, value: unknown) =>
        typeof value === "string" ? plainCharacters(value) : value,
    );
  } catch {
    return { success: false, problem: "it isn't valid JSON." };
  }
  const result = schema.safeParse(json);
  return result.success
    ? { success: true, data: result.data }
    : {
        success: false,
        problem: `it doesn't match the required format:\n${z.prettifyError(result.error)}`,
      };
}

function createLlmClient({
  provider,
  apiKey,
  model,
  fetch: fetchFn = (input, init) => fetch(input, init),
  settings: settingsOverride = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxWaitSeconds = 0,
  onWait,
}: LlmClientOptions): LlmClient {
  const { name, baseUrl } = PROVIDERS[provider];
  const { mode, reasoningEffort, maxOutputTokens } = {
    ...modelSettings(provider, model),
    ...settingsOverride,
  };

  // providers sometimes quote the key back in their error messages
  function redact(text: string): string {
    return apiKey === "" ? text : text.replaceAll(apiKey, "[API key]");
  }

  function llmError(
    kind: LlmErrorKind,
    message: string,
    details: LlmErrorDetails = {},
  ): LlmError {
    const { detail } = details;
    return new LlmError(kind, redact(message), {
      ...details,
      detail: detail === undefined ? undefined : redact(detail),
    });
  }

  function failedReply(response: Response, text: string): Reply {
    const { message, code, refusedReply = "" } = providerError(text);
    const { status } = response;
    const details = { status, detail: message };

    if (code === "json_validate_failed") {
      return { ok: false, content: refusedReply, problem: message };
    }
    // Gemini answers a bad key with 400 rather than 401
    if (status === 401 || status === 403 || /api[ _-]?key/i.test(message)) {
      throw llmError(
        "auth",
        `${name} didn't accept the API key. Check that it's copied in full and still active.`,
        details,
      );
    }
    // Groq refuses a request over a model's limit for a minute with 429 as well, though
    // waiting won't help
    if (status === 413 || /request too large/i.test(message)) {
      throw llmError(
        "too-large",
        `This is more than ${name} takes at once with ${model}.`,
        details,
      );
    }
    if (status === 429) {
      const seconds = retryAfterSeconds(response, message);
      if (seconds === undefined) {
        throw llmError(
          "rate-limit",
          `${name}'s rate limit or daily quota is used up. Try again later.`,
          details,
        );
      }
      throw llmError(
        "rate-limit",
        `${name}'s rate limit or daily quota is used up. Try again in ${waitInWords(seconds)}.`,
        { ...details, retryAfterSeconds: seconds },
      );
    }
    if (status >= 500) {
      throw llmError(
        "provider",
        `${name} had a problem on its side (${String(status)}). Try again in a moment.`,
        details,
      );
    }
    throw llmError(
      "bad-request",
      `${name} rejected the request: ${message}`,
      details,
    );
  }

  async function post(
    body: object,
    signal: AbortSignal | undefined,
  ): Promise<Reply> {
    const timeout = AbortSignal.timeout(timeoutMs);
    let response: Response;
    let text: string;
    try {
      response = await fetchFn(`${baseUrl}chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      text = await response.text();
    } catch (error) {
      signal?.throwIfAborted();
      if (timeout.aborted) {
        throw llmError(
          "timeout",
          `${name} didn't answer within ${String(Math.round(timeoutMs / 1000))} seconds.`,
          { cause: error },
        );
      }
      throw llmError(
        "network",
        `Couldn't reach ${name}. Check the connection and try again.`,
        { cause: error },
      );
    }

    if (!response.ok) {
      return failedReply(response, text);
    }
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      json = undefined;
    }
    const parsed = completionSchema.safeParse(json);
    if (!parsed.success) {
      throw llmError(
        "provider",
        `${name} sent something other than a chat completion.`,
        { status: response.status, detail: text.slice(0, 300) },
      );
    }
    const { choices, usage } = parsed.data;
    // a model held to a schema closes its JSON when it runs out of room, so a reply with
    // half of it missing is valid and looks complete
    if (
      choices[0]?.finish_reason === "length" ||
      (usage?.completion_tokens ?? 0) >= (maxOutputTokens ?? Infinity)
    ) {
      throw llmError(
        "too-large",
        `The answer got too long for ${model} and was cut off.`,
        { detail: `${String(usage?.completion_tokens)} tokens` },
      );
    }
    return {
      ok: true,
      content: choices[0]?.message.content ?? "",
      usage: {
        inputTokens: usage?.prompt_tokens ?? 0,
        outputTokens: usage?.completion_tokens ?? 0,
      },
    };
  }

  async function postWhenAllowed(
    body: object,
    signal: AbortSignal | undefined,
  ): Promise<Reply> {
    let left = maxWaitSeconds;
    for (;;) {
      try {
        return await post(body, signal);
      } catch (error) {
        if (!(error instanceof LlmError) || error.kind !== "rate-limit") {
          throw error;
        }
        const seconds = error.retryAfterSeconds;
        if (seconds === undefined || seconds > left) throw error;
        left -= seconds;
        onWait?.(seconds);
        await sleep(seconds, signal);
      }
    }
  }

  return {
    async completeJson<T>({
      task,
      system,
      user,
      schema,
      temperature,
      signal,
    }: JsonRequest<T>): Promise<JsonCompletion<T>> {
      const jsonSchema = toStructuredOutputSchema(schema);
      const messages: Message[] = [
        {
          role: "system",
          content:
            mode === "json_schema"
              ? system
              : `${system}\n\n${schemaInstructions(jsonSchema)}`,
        },
        { role: "user", content: user },
      ];
      // what's undefined isn't sent, as JSON leaves it out
      const request = {
        model,
        response_format:
          mode === "json_schema"
            ? {
                type: "json_schema",
                json_schema: { name: task, strict: true, schema: jsonSchema },
              }
            : { type: "json_object" },
        temperature,
        reasoning_effort: reasoningEffort,
        max_completion_tokens: maxOutputTokens,
      };

      const usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };
      let problem = "";
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const reply = await postWhenAllowed({ ...request, messages }, signal);
        if (reply.ok) {
          usage.inputTokens += reply.usage.inputTokens;
          usage.outputTokens += reply.usage.outputTokens;
          const result = parseReply(reply.content, schema);
          if (result.success) {
            return { data: result.data, usage, attempts: attempt };
          }
          problem = result.problem;
        } else {
          problem = reply.problem;
        }
        if (reply.content === "") continue;
        messages.push(
          { role: "assistant", content: reply.content },
          {
            role: "user",
            content: `That reply can't be used: ${problem}\n\nReply again with the complete, corrected JSON.`,
          },
        );
      }
      throw llmError(
        "invalid-output",
        `${name}'s reply didn't have the expected shape, even after a retry.`,
        { detail: problem },
      );
    },
  };
}

export { createLlmClient };
export type {
  JsonCompletion,
  JsonRequest,
  LlmClient,
  LlmClientOptions,
  TokenUsage,
};
