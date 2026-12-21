import { describe, expect, test } from "vitest";
import { cvFileName, languageName } from "../../../src/core/fileName.ts";

describe("cvFileName", () => {
  test("joins name, CV and language with hyphens", () => {
    expect(cvFileName("Alex Morgan", "English", "pdf")).toBe(
      "Alex-Morgan-CV-English.pdf",
    );
  });

  test("collapses extra whitespace and keeps diacritics", () => {
    expect(cvFileName("  Ana   Marija  Petrović ", "Serbian", "docx")).toBe(
      "Ana-Marija-Petrović-CV-Serbian.docx",
    );
  });

  test("removes characters that are not allowed in file names", () => {
    expect(cvFileName('Alex/Morgan?"', "English", "md")).toBe(
      "AlexMorgan-CV-English.md",
    );
  });

  test("still produces a usable name when the name is empty", () => {
    expect(cvFileName("", "English", "txt")).toBe("CV-English.txt");
  });
});

describe("languageName", () => {
  test("names the language in English", () => {
    expect(languageName("en")).toBe("English");
    expect(languageName("sr-Latn")).toBe("Serbian (Latin)");
    expect(languageName("de")).toBe("German");
  });

  test("falls back to the code when it isn't a language tag", () => {
    expect(languageName("not a tag")).toBe("not a tag");
  });
});
