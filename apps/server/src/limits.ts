import type { Request, RequestHandler } from "express";
import { rateLimit, type RateLimitInfo } from "express-rate-limit";
import { Refusal } from "./refusal.ts";

const WINDOW_MS = 10 * 60 * 1000;

// Lets only the app's own pages call the server from a browser. A program can claim any
// origin, so this keeps other sites from using the server, and the limits hold off the rest.
export function onlyFrom(webOrigin: string): RequestHandler {
  return (request, response, next) => {
    response.vary("Origin");
    const origin = request.get("origin");
    if (origin !== undefined && origin !== webOrigin) {
      throw new Refusal(403, "wrong-origin");
    }
    response.set("Access-Control-Allow-Origin", webOrigin);
    if (request.method === "OPTIONS") {
      response
        .set({
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "content-type",
          "Access-Control-Max-Age": "86400",
        })
        .sendStatus(204);
      return;
    }
    next();
  };
}

// Counts are kept in memory only, and forgotten when the ten minutes are over.
export function perVisitor(limit: number): RequestHandler {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: false,
    legacyHeaders: false,
    // it would print a visitor's address; settings.ts says how many proxies there are
    validate: false,
    handler: (request, _response, next) => {
      const { resetTime } = (request as Request & { rateLimit: RateLimitInfo })
        .rateLimit;
      const left = resetTime ? resetTime.getTime() - Date.now() : WINDOW_MS;
      next(
        new Refusal(429, "too-many-requests", {
          retryAfterSeconds: Math.max(1, Math.ceil(left / 1000)),
        }),
      );
    },
  });
}

export function atMost<Args extends unknown[], Result>(
  max: number,
  run: (...args: Args) => Promise<Result>,
): (...args: Args) => Promise<Result> {
  let running = 0;
  return async (...args) => {
    if (running >= max) throw new Refusal(503, "busy");
    running += 1;
    try {
      return await run(...args);
    } finally {
      running -= 1;
    }
  };
}
