import { SERVER_PROBLEMS } from "@cv-guider/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canReadLinks, LinkError, readLink } from "./read-link.ts";

const API = "https://api.example.com";
const LINK = "https://blog.example/show-your-work";
const ARTICLE = { url: LINK, title: "Show your work", text: "Link the code." };

const fetchMock = vi.fn<typeof fetch>();

const answer = (status: number, body: unknown) => {
  fetchMock.mockResolvedValue(
    new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status,
    }),
  );
};

const read = (signal = new AbortController().signal) => readLink(LINK, signal);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("VITE_API_URL", API);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("canReadLinks", () => {
  it.each([
    ["the address it was built with", API, false, true],
    ["the local server in development", undefined, true, true],
    ["none in a build without an address", undefined, false, false],
    ["none when that's asked for in development", "", true, false],
  ])("has %s", (_name, url, isDev, expected) => {
    vi.stubEnv("VITE_API_URL", url);
    vi.stubEnv("DEV", isDev);
    expect(canReadLinks()).toBe(expected);
  });
});

describe("readLink", () => {
  it("sends the link and nothing else", async () => {
    answer(200, ARTICLE);
    expect(await read()).toEqual(ARTICLE);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toEqual(new URL(`${API}/api/extract-url`));
    expect(init).toMatchObject({
      method: "POST",
      body: JSON.stringify({ url: LINK }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  });

  it.each(SERVER_PROBLEMS)("puts %s into words", async (code) => {
    answer(422, { error: { code } });
    const error = await read().catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(LinkError);
    expect((error as LinkError).message).toMatch(/^[A-Z].*\.$/);
  });

  it.each([
    [20, "in a minute"],
    [61, "in 2 minutes"],
  ])("says how long to wait: %i seconds", async (retryAfterSeconds, words) => {
    answer(429, { error: { code: "too-many-requests", retryAfterSeconds } });
    await expect(read()).rejects.toThrow(`Try again ${words}.`);
  });

  it.each([
    ["an article without its text", 200, { url: LINK }],
    ["a link that isn't one", 200, { ...ARTICLE, url: "javascript:alert(1)" }],
    ["a code from a later server", 422, { error: { code: "on-strike" } }],
    ["a page of its proxy", 502, "<h1>Bad gateway</h1>"],
  ])("doesn't trust %s", async (_name, status, body) => {
    answer(status, body);
    await expect(read()).rejects.toThrow("went wrong on the app's server");
  });

  it("says when the server can't be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(read()).rejects.toThrow("The app can't reach its server.");
  });

  it("stops without a message when the person cancels", async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation((_url, init) => {
      controller.abort();
      return Promise.reject(init?.signal?.reason as Error);
    });
    await expect(read(controller.signal)).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});
