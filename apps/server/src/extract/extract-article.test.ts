import { describe, expect, it } from "vitest";
import { extractArticle } from "./extract-article.ts";

const page = (html: string) => ({
  url: "https://blog.example/",
  contentType: "text/html",
  body: new TextEncoder().encode(html),
});

const SENTENCE = "Put the projects that show what you can do first. ";

describe("extractArticle", () => {
  it("reads a page in a thread of its own", async () => {
    const article = await extractArticle(
      page(`<title>Advice</title><article><p>${SENTENCE.repeat(10)}</p>`),
    );
    expect(article).toEqual({
      url: "https://blog.example/",
      title: "Advice",
      text: SENTENCE.repeat(10).trim(),
    });
  });

  it("says when there's no article", async () => {
    await expect(extractArticle(page("<p>Hi</p>"))).rejects.toMatchObject({
      code: "no-article",
    });
  });

  it("ends a thread that takes too long, and goes on meanwhile", async () => {
    let ticks = 0;
    const timer = setInterval(() => (ticks += 1), 5);
    const reading = extractArticle(page(`<p>${SENTENCE}</p>`.repeat(60_000)), {
      timeoutMs: 200,
    });
    await expect(reading).rejects.toMatchObject({ code: "page-too-large" });
    clearInterval(timer);
    expect(ticks).toBeGreaterThan(5);
  });

  it("ends a thread that takes too much memory, and no more than that", async () => {
    const reading = extractArticle(page(`<p>${SENTENCE}</p>`.repeat(60_000)), {
      maxMemoryMb: 60,
    });
    await expect(reading).rejects.toMatchObject({ code: "page-too-large" });
  });
});
