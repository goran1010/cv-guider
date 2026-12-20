import express, { type ErrorRequestHandler, type Express } from "express";
import helmet from "helmet";
import { log as writeLog, type Log } from "./log.ts";
import { Refusal } from "./refusal.ts";
import { logRequests } from "./request-log.ts";
import type { Settings } from "./settings.ts";

export interface AppOptions {
  settings: Settings;
  log?: Log;
}

// The message is left out: Node puts the address it was working on into some of them.
function withoutMessage(error: unknown): { error: string; at?: string } {
  if (!(error instanceof Error)) return { error: typeof error };
  const at = error.stack
    ?.split("\n")
    .filter((line) => /^\s+at /.test(line))
    .slice(0, 5)
    .map((line) => line.trim())
    .join(" < ");
  return { error: error.name, ...(at === undefined ? {} : { at }) };
}

export function createApp({ settings, log = writeLog }: AppOptions): Express {
  const app = express();
  app.set("trust proxy", settings.trustedProxies);
  app.use(logRequests(log), helmet());

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.use(() => {
    throw new Refusal(404, "no-such-route");
  });

  const answerErrors: ErrorRequestHandler = (
    error: unknown,
    _request,
    response,
    next,
  ) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    const isRefusal = error instanceof Refusal;
    if (!isRefusal) log("failure", withoutMessage(error));
    const { status, code } = isRefusal
      ? error
      : new Refusal(500, "server-error");
    response.locals["code"] = code;
    response.status(status).json({ error: { code } });
  };
  app.use(answerErrors);

  return app;
}
