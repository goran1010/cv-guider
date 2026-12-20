import type { Article } from "@cv-guider/core";
import { Worker } from "node:worker_threads";
import type { Page } from "../fetch-page/fetch-page.ts";
import { Refusal } from "../refusal.ts";

export interface ExtractOptions {
  timeoutMs?: number;
  maxMemoryMb?: number;
}

// Reads a page in a thread of its own, which is ended when it takes too long or too much
// memory, so one bad page can't hold up or take down the server. An article of 100 KB
// takes about half a second and less than 64 MB.
export async function extractArticle(
  page: Page,
  { timeoutMs = 5_000, maxMemoryMb = 128 }: ExtractOptions = {},
): Promise<Article> {
  const worker = new Worker(new URL("worker.ts", import.meta.url), {
    workerData: page,
    resourceLimits: { maxOldGenerationSizeMb: maxMemoryMb },
    // what reads strangers' pages gets none of the server's settings
    env: {},
  });
  const { promise, resolve, reject } = Promise.withResolvers<
    Article | undefined
  >();
  const timer = setTimeout(() => {
    reject(new Refusal(422, "page-too-large"));
  }, timeoutMs);
  worker.once("message", resolve);
  worker.once("error", (cause) => {
    const isOutOfMemory =
      cause instanceof Error &&
      "code" in cause &&
      cause.code === "ERR_WORKER_OUT_OF_MEMORY";
    reject(
      isOutOfMemory
        ? new Refusal(422, "page-too-large")
        : new Refusal(422, "no-article", { cause }),
    );
  });
  try {
    const article = await promise;
    if (article === undefined) throw new Refusal(422, "no-article");
    return article;
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}
