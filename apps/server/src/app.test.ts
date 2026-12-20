import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.ts";
import type { Log } from "./log.ts";
import { readSettings } from "./settings.ts";
import { start } from "./testing/start.ts";

async function startApp() {
  const log = vi.fn<Log>();
  const url = await start(createApp({ settings: readSettings({}), log }));
  return { url, log };
}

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
});
