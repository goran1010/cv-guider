import type { RequestHandler } from "express";
import type { Log } from "./log.ts";

// One line for each request: which route, and how it ended. Never who asked or for what,
// so a path that isn't one of ours is left out too.
export function logRequests(log: Log): RequestHandler {
  return (request, response, next) => {
    const start = performance.now();
    response.on("close", () => {
      const route: unknown = (request.route as { path?: unknown } | undefined)
        ?.path;
      if (route === "/health") return;
      const code: unknown = response.locals["code"];
      log("request", {
        method: request.method,
        route: typeof route === "string" ? route : "none",
        status: response.writableFinished ? response.statusCode : "left early",
        ...(typeof code === "string" ? { code } : {}),
        ms: Math.round(performance.now() - start),
      });
    });
    next();
  };
}
