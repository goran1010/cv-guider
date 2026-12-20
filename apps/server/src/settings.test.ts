import { describe, expect, it } from "vitest";
import { readSettings } from "./settings.ts";

describe("readSettings", () => {
  it("has what development needs, and trusts no proxy", () => {
    expect(readSettings({})).toEqual({
      port: 3001,
      webOrigin: "http://localhost:5173",
      trustedProxies: 0,
    });
  });

  it("reads the environment", () => {
    expect(
      readSettings({
        PORT: "8080",
        WEB_ORIGIN: "https://cv.example",
        TRUSTED_PROXIES: "1",
      }),
    ).toEqual({
      port: 8080,
      webOrigin: "https://cv.example",
      trustedProxies: 1,
    });
  });

  it.each([
    { PORT: "web" },
    { PORT: "" },
    { WEB_ORIGIN: "https://cv.example/" },
    { WEB_ORIGIN: "*" },
    { TRUSTED_PROXIES: "true" },
  ])("names the setting that's wrong: %o", (env) => {
    expect(() => readSettings(env)).toThrow(Object.keys(env)[0]);
  });
});
