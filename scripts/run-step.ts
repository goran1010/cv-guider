// Runs one AI task against a real model for the evaluation scripts: records every reply,
// waits when a model is overloaded or out of quota for the minute, and never throws for
// an answer that didn't work.

import { setTimeout as sleep } from "node:timers/promises";
import { LlmError, type TokenUsage } from "../src/core/index.ts";
import { redact } from "./providers.ts";

const MAX_WAITS = 8;
const LONGEST_WAIT_SECONDS = 90;
const OVERLOAD_WAIT_SECONDS = 10;

interface Reply {
  status: number;
  limits: Record<string, string>;
  content: unknown;
}

interface Step<Result> {
  outcome: string;
  detail: string | null;
  // of the last try, without the waiting before it
  seconds: number;
  attempts: number | null;
  usage: TokenUsage | null;
  result: Result | null;
  replies: Reply[];
}

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

// the model's own output when the reply is a chat completion, else the whole body
function replyContent(text: string): unknown {
  const body = parsed(text);
  const choices = field(body, "choices");
  const content = Array.isArray(choices)
    ? field(field(choices[0], "message"), "content")
    : undefined;
  return typeof content === "string" ? parsed(content) : body;
}

function recordingFetch(replies: Reply[], apiKey: string): typeof fetch {
  return async (input, init) => {
    const response = await fetch(input, init);
    const text = redact(await response.clone().text(), apiKey);
    replies.push({
      status: response.status,
      limits: Object.fromEntries(
        [...response.headers].filter(([name]) => name.includes("ratelimit")),
      ),
      content: replyContent(text),
    });
    return response;
  };
}

function waitFor({ kind, retryAfterSeconds }: LlmError): number | null {
  if (kind === "provider") return OVERLOAD_WAIT_SECONDS;
  return kind === "rate-limit" &&
    retryAfterSeconds !== undefined &&
    retryAfterSeconds <= LONGEST_WAIT_SECONDS
    ? retryAfterSeconds + 1
    : null;
}

async function runStep<Result>(
  label: string,
  replies: Reply[],
  task: () => Promise<{ result: Result; usage: TokenUsage; attempts: number }>,
): Promise<Step<Result>> {
  for (let waits = 0; ; waits++) {
    const started = performance.now();
    const seconds = () => (performance.now() - started) / 1000;
    try {
      const done = await task();
      const step = { ...done, seconds: seconds(), replies };
      return { ...step, outcome: "ok", detail: null };
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      const wait = waitFor(error);
      if (wait === null || waits === MAX_WAITS) {
        return {
          outcome: error.kind,
          detail: error.detail ?? error.message,
          seconds: seconds(),
          attempts: null,
          usage: null,
          result: null,
          replies,
        };
      }
      const numbers = /Limit \d+.*?Requested \d+/.exec(error.detail ?? "");
      console.log(
        `${label}: ${error.kind}, waiting ${String(wait)} s${numbers ? ` (${numbers[0]})` : ""}`,
      );
      await sleep(wait * 1000);
    }
  }
}

export { recordingFetch, runStep };
export type { Reply, Step };
