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
