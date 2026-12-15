import { describe, expect, it } from "vitest";
import { cvFileName } from "./file-name.ts";

describe("cvFileName", () => {
  it("joins name, CV and language with hyphens", () => {
    expect(cvFileName("Alex Morgan", "English", "pdf")).toBe(
      "Alex-Morgan-CV-English.pdf",
    );
  });

  it("collapses extra whitespace and keeps diacritics", () => {
    expect(cvFileName("  Ana   Marija  Petrović ", "Serbian", "docx")).toBe(
      "Ana-Marija-Petrović-CV-Serbian.docx",
    );
  });

  it("removes characters that are not allowed in file names", () => {
    expect(cvFileName('Alex/Morgan?"', "English", "md")).toBe(
      "AlexMorgan-CV-English.md",
    );
  });

  it("still produces a usable name when the name is empty", () => {
    expect(cvFileName("", "English", "txt")).toBe("CV-English.txt");
  });
});
