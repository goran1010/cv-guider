import { describe, expect, test } from "vitest";
import { defaultPack } from "../../../src/core/defaultPack/defaultPack.ts";
import { sourceAt, webAddress } from "../../../src/core/links.ts";
import { newLink, newNote } from "../../../src/core/sources.ts";

describe("webAddress", () => {
  test.each([
    ["https://blog.example/a?b=1#c", "https://blog.example/a?b=1#c"],
    ["  http://blog.example ", "http://blog.example/"],
    ["blog.example/show-your-work", "https://blog.example/show-your-work"],
    ["www.blog.example", "https://www.blog.example/"],
  ])("takes %j", (typed, address) => {
    expect(webAddress(typed)).toBe(address);
  });

  test.each([
    "",
    "portfolio",
    "show your work",
    "javascript:alert(1)",
    "mailto:dana@blog.example",
    "file:///etc/passwd",
    "https://",
  ])("doesn't take %j", (typed) => {
    expect(webAddress(typed)).toBeUndefined();
  });
});

describe("sourceAt", () => {
  function link(url: string) {
    return newLink(
      { title: "Show your work", content: "Link the code." },
      { url },
    );
  }

  const saved = link("https://www.blog.example/Show-it/?page=2&lang=en");

  test.each([
    "https://www.blog.example/Show-it/?page=2&lang=en",
    "http://blog.example/Show-it?lang=en&page=2#part",
    "https://blog.example/Show-it?page=2&lang=en&utm_source=news&fbclid=x",
    "https://web.archive.org/web/20200101000000/https://blog.example/Show-it?page=2&lang=en",
  ])("finds the same article by %s", (url) => {
    expect(sourceAt([saved], url)).toBe(saved);
  });

  test.each([
    "https://www.blog.example/Show-it/?page=3&lang=en",
    "https://www.blog.example/show-it/?page=2&lang=en",
    "https://other.example/Show-it/?page=2&lang=en",
    "https://web.archive.org/",
    "not a link",
  ])("finds nothing by %s", (url) => {
    const note = newNote({ title: "A note", content: url });
    expect(sourceAt([note, saved], url)).toBeUndefined();
  });

  test("knows a default source that's kept as an archived copy", () => {
    const { resources } = defaultPack();
    expect(
      sourceAt(
        resources,
        "https://hbr.org/2013/04/how-to-explain-your-career-tra?utm_medium=social",
      )?.title,
    ).toBe("How to Explain Your Career Transition");
  });
});
