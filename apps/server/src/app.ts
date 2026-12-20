import {
  ARTICLE_PATH,
  articleRequestSchema,
  type Article,
} from "@cv-guider/core";
import express, { type Express } from "express";
import helmet from "helmet";
import { answerErrors } from "./answer-errors.ts";
import { atMost, onlyFrom, perVisitor } from "./limits.ts";
import { log as writeLog, type Log } from "./log.ts";
import { readArticle as readFromSite } from "./read-article.ts";
import { Refusal } from "./refusal.ts";
import { logRequests } from "./request-log.ts";
import type { Settings } from "./settings.ts";

// each can take 128 MB while it's read
const PAGES_AT_ONCE = 5;

const PAGES_PER_VISITOR = 20;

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

  const readOne = atMost(PAGES_AT_ONCE, readArticle);
  app
    .route(ARTICLE_PATH)
    .all(onlyFrom(settings.webOrigin))
    .post(
      perVisitor(PAGES_PER_VISITOR),
      express.json({ limit: "8kb" }),
      async (request, response) => {
        const asked = articleRequestSchema.safeParse(request.body);
        if (!asked.success) throw new Refusal(400, "bad-request");
        response.json(await readOne(asked.data.url));
      },
    );

  app.use(() => {
    throw new Refusal(404, "no-such-route");
  });

  app.use(answerErrors(log));

  return app;
}
