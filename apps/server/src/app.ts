import {
  ARTICLE_PATH,
  articleRequestSchema,
  type Article,
} from "@cv-guider/core";
import express, { type Express } from "express";
import helmet from "helmet";
import { readArticle as readFromSite } from "./read-article.ts";
import { answerErrors } from "./answer-errors.ts";
import { log as writeLog, type Log } from "./log.ts";
import { Refusal } from "./refusal.ts";
import { logRequests } from "./request-log.ts";
import type { Settings } from "./settings.ts";

export interface AppOptions {
  settings: Settings;
  log?: Log;
  readArticle?: (url: string) => Promise<Article>;
}

export function createApp({
  settings,
  log = writeLog,
  readArticle = readFromSite,
}: AppOptions): Express {
  const app = express();
  app.set("trust proxy", settings.trustedProxies);
  app.use(logRequests(log), helmet());

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.post(
    ARTICLE_PATH,
    express.json({ limit: "8kb" }),
    async (request, response) => {
      const asked = articleRequestSchema.safeParse(request.body);
      if (!asked.success) throw new Refusal(400, "bad-request");
      response.json(await readArticle(asked.data.url));
    },
  );

  app.use(() => {
    throw new Refusal(404, "no-such-route");
  });

  app.use(answerErrors(log));

  return app;
}
