import { describe, expect, test } from "vitest";
import {
  isCodeLink,
  linkLabel,
  linksIn,
  withoutBrokenLinks,
} from "../../../../src/core/cvImport/linksIn.ts";

const urls = (text: string, options?: { bare: boolean }) =>
  linksIn(text, options).map(({ url }) => url);

describe("linksIn", () => {
  test("finds addresses with and without https://, and none twice", () => {
    expect(
      urls(
        "See https://example.com/a, www.example.org and (github.com/ada/notes). Again: https://example.com/a",
      ),
    ).toEqual([
      "https://example.com/a",
      "https://www.example.org/",
      "https://github.com/ada/notes",
    ]);
  });

  test("keeps the text as it was written", () => {
    expect(linksIn("Code: github.com/ada/notes.")).toEqual([
      { written: "github.com/ada/notes", url: "https://github.com/ada/notes" },
    ]);
  });

  test.each([
    "Node.js/Express",
    "main.py/utils",
    "and/or",
    "ASP.NET/C#",
    "ada@example.com/x",
    "06/2022",
  ])("takes %s for no link", (text) => {
    expect(urls(text, { bare: true })).toEqual([]);
  });

  test("counts an address without a path only where asked for", () => {
    expect(urls("ada.dev")).toEqual([]);
    expect(urls("ada.dev | ada@example.com", { bare: true })).toEqual([
      "https://ada.dev/",
    ]);
  });
});

describe("withoutBrokenLinks", () => {
  test("puts an address back together that broke at a hyphen", () => {
    expect(
      withoutBrokenLinks("https://ada-\nlovelace.example.com\nWell-\nknown"),
    ).toBe("https://ada-lovelace.example.com\nWell-\nknown");
  });
});

describe("linkLabel and isCodeLink", () => {
  test("know the usual places", () => {
    expect(linkLabel("https://github.com/ada")).toBe("GitHub");
    expect(linkLabel("https://www.linkedin.com/in/ada")).toBe("LinkedIn");
    expect(linkLabel("https://ada.example.com")).toBe("Website");
    expect(isCodeLink("https://gitlab.com/ada/notes")).toBe(true);
    expect(isCodeLink("https://notes.example.com")).toBe(false);
  });
});
