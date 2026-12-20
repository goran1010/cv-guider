import { describe, expect, it } from "vitest";
import { shareFoundIn, sourceWords } from "./same-words.ts";

describe("sourceWords", () => {
  const { has } = sourceWords(
    "Employee of the Year, Riverbend\nMedia (2024)\nC++, Node.js, HTML/CSS",
  );

  it.each(["Riverbend Media", "employee of the year", "C++", "Node.js", "CSS"])(
    "finds %s, whatever its case, punctuation and line breaks",
    (value) => {
      expect(has(value)).toBe(true);
    },
  );

  it.each([
    "Riverbend Studio",
    "Media Riverbend",
    "C",
    "Nod",
    "River",
    "",
    "–",
  ])('doesn\'t find "%s"', (value) => {
    expect(has(value)).toBe(false);
  });
});

describe("shareFoundIn", () => {
  it("is the share of a text's words that the others have", () => {
    expect(
      shareFoundIn("Mentor, Code Saturdays 2023", ["mentor", "Code Saturdays"]),
    ).toBe(0.75);
  });

  it("counts a text without words as found", () => {
    expect(shareFoundIn("---", [])).toBe(1);
  });
});
