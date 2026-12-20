import { describe, expect, it, vi } from "vitest";
import { createApp, type AppOptions } from "./app.ts";
import type { Log } from "./log.ts";
import { Refusal } from "./refusal.ts";
import { readSettings } from "./settings.ts";
import { start } from "./testing/start.ts";

const ARTICLE = { url: "https://blog.example/", text: "Show your work." };

async function startApp({
  env = {},
  ...options
}: Partial<AppOptions> & { env?: NodeJS.ProcessEnv } = {}) {
  const log = vi.fn<Log>();
  const readArticle = vi.fn(() => Promise.resolve(ARTICLE));
  const url = await start(
    createApp({ settings: readSettings(env), log, readArticle, ...options }),
  );
  return { url, log, readArticle };
}

const ask = (
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
) =>
  fetch(`${url}/api/extract-url`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("the server", () => {
  it("says that it's up, without a line in the log for each check", async () => {
    const { url, log } = await startApp();
    const response = await fetch(`${url}/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(response.headers.get("x-powered-by")).toBeNull();
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(log).not.toHaveBeenCalled();
  });

  it("answers an unknown address with a code, and logs neither the address nor who asked", async () => {
    const { url, log } = await startApp();
    const response = await fetch(`${url}/private.example?url=secret.example`);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "no-such-route" } });
    await vi.waitFor(() => {
      expect(log).toHaveBeenCalledOnce();
    });
    expect(log).toHaveBeenCalledWith("request", {
      method: "GET",
      route: "none",
      status: 404,
      code: "no-such-route",
      ms: expect.any(Number) as number,
    });
  });

  it("gives the article behind a link, and doesn't log the link", async () => {
    const { url, log, readArticle } = await startApp();
    const response = await ask(url, { url: "https://blog.example" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(ARTICLE);
    expect(readArticle).toHaveBeenCalledWith("https://blog.example");
    await vi.waitFor(() => {
      expect(log).toHaveBeenCalledOnce();
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("blog.example");
  });

  it.each([
    ["not JSON", "{"],
    ["no link", {}],
    ["more than a link", { url: "https://blog.example", model: "x" }],
    ["a link that's too long", { url: `https://${"a".repeat(2_048)}` }],
    ["a huge body", { url: "a".repeat(100_000) }],
  ])("refuses %s", async (_name, body) => {
    const { url, readArticle } = await startApp();
    const response = await ask(url, body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "bad-request" } });
    expect(readArticle).not.toHaveBeenCalled();
  });

  it("says why a link can't be read", async () => {
    const { url } = await startApp({
      readArticle: () => Promise.reject(new Refusal(422, "site-refused")),
    });
    const response = await ask(url, { url: "https://blog.example" });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: { code: "site-refused" } });
  });

  it("logs where something unexpected happened, without its message", async () => {
    const { url, log } = await startApp({
      readArticle: () => Promise.reject(new TypeError("secret.example")),
    });
    const response = await ask(url, { url: "https://secret.example" });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: { code: "server-error" } });
    expect(log).toHaveBeenCalledWith("failure", {
      error: "TypeError",
      at: expect.stringContaining("app.test.ts") as string,
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  });
});

describe("who may ask, and how much", () => {
  const LINK = { url: "https://blog.example" };
  const codeOf = async (response: Response) =>
    ((await response.json()) as { error?: { code: string } }).error?.code;

  it("lets the app's pages read the answers, refusals included", async () => {
    const { url } = await startApp({
      env: { WEB_ORIGIN: "https://cv.example" },
    });
    const origin = { origin: "https://cv.example" };
    for (const body of [LINK, {}]) {
      const response = await ask(url, body, origin);
      expect(response.headers.get("access-control-allow-origin")).toBe(
        "https://cv.example",
      );
    }
  });

  it("answers the browser's question before the request", async () => {
    const { url, readArticle } = await startApp();
    const response = await fetch(`${url}/api/extract-url`, {
      method: "OPTIONS",
      headers: {
        origin: "http://localhost:5173",
        "access-control-request-method": "POST",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-headers")).toBe(
      "content-type",
    );
    expect(response.headers.get("access-control-allow-credentials")).toBeNull();
    expect(readArticle).not.toHaveBeenCalled();
  });

  it.each([
    "https://other.example",
    "http://localhost:5173.other.example",
    "null",
  ])("refuses the pages of another site: %s", async (origin) => {
    const { url, readArticle } = await startApp();
    const response = await ask(url, LINK, { origin });
    expect(response.status).toBe(403);
    expect(await codeOf(response)).toBe("wrong-origin");
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(readArticle).not.toHaveBeenCalled();
  });

  const from = (forwarded: string) => ({ "x-forwarded-for": forwarded });

  it("reads 20 pages for a visitor, then says how long to wait", async () => {
    const { url, readArticle } = await startApp();
    for (let count = 0; count < 20; count++) {
      expect((await ask(url, LINK)).status).toBe(200);
    }
    // without a proxy of ours, the header is only the visitor's word
    const response = await ask(url, LINK, from("198.51.100.7"));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: {
        code: "too-many-requests",
        retryAfterSeconds: expect.closeTo(600, -1) as number,
      },
    });
    expect(readArticle).toHaveBeenCalledTimes(20);
  });

  it("counts visitors behind one proxy apart, by the address that the proxy saw", async () => {
    const { url } = await startApp({ env: { TRUSTED_PROXIES: "1" } });
    for (let count = 0; count < 20; count++) {
      const madeUp = `10.0.0.${count.toString()}`;
      await ask(url, LINK, from(`${madeUp}, 198.51.100.7`));
    }
    const asAnother = await ask(url, LINK, from("10.9.9.9, 198.51.100.7"));
    expect(await codeOf(asAnother)).toBe("too-many-requests");
    expect((await ask(url, LINK, from("198.51.100.8"))).status).toBe(200);
  });

  it("reads five pages at once, and says when it's busy", async () => {
    const finish: (() => void)[] = [];
    const { url } = await startApp({
      readArticle: () =>
        new Promise((resolve) => {
          finish.push(() => {
            resolve(ARTICLE);
          });
        }),
    });
    const reading = Array.from({ length: 5 }, () => ask(url, LINK));
    await vi.waitFor(() => {
      expect(finish).toHaveLength(5);
    });
    const oneMore = await ask(url, LINK);
    expect(oneMore.status).toBe(503);
    expect(await codeOf(oneMore)).toBe("busy");

    finish.forEach((end) => {
      end();
    });
    expect((await Promise.all(reading)).map(({ status }) => status)).toEqual(
      Array(5).fill(200),
    );
    const later = ask(url, LINK);
    await vi.waitFor(() => {
      expect(finish).toHaveLength(6);
    });
    finish[5]?.();
    expect((await later).status).toBe(200);
  });
});
