import { parentPort, workerData } from "node:worker_threads";
import type { Page } from "../fetch-page/fetch-page.ts";
import { articleIn } from "./article-in.ts";

parentPort?.postMessage(articleIn(workerData as Page));
