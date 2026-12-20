import type { ServerError } from "@cv-guider/core";
import type { ErrorRequestHandler } from "express";
import type { Log, LogEntry } from "./log.ts";
import { Refusal } from "./refusal.ts";

// Express's body parser marks what's wrong with the request itself with a 4xx status
function isBadRequest(error: unknown): boolean {
  if (!(error instanceof Error) || !("status" in error)) return false;
  const { status } = error;
  return typeof status === "number" && status >= 400 && status < 500;
}

function refusalFor(error: unknown): Refusal {
  if (error instanceof Refusal) return error;
  return isBadRequest(error)
    ? new Refusal(400, "bad-request")
    : new Refusal(500, "server-error", { cause: error });
}

// The message is left out: some of Node's have the address it was working on.
function withoutMessage(error: unknown): LogEntry {
  if (!(error instanceof Error)) return { error: typeof error };
  const places = (error.stack ?? "").match(/^\s+at .*$/gm) ?? [];
  return {
    error: error.name,
    ...("code" in error ? { code: String(error.code) } : {}),
    at: places
      .slice(0, 5)
      .map((line) => line.trim())
      .join(" < "),
  };
}

export function answerErrors(log: Log): ErrorRequestHandler {
  return (error: unknown, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    const { status, code, retryAfterSeconds, cause } = refusalFor(error);
    if (cause !== undefined) log("failure", withoutMessage(cause));
    response.locals["code"] = code;
    response.status(status).json({
      error: {
        code,
        ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
      },
    } satisfies ServerError);
  };
}
