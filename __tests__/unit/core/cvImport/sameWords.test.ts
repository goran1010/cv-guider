import { describe, expect, test } from "vitest";
import {
  sourceWords,
  wordsMissingFrom,
} from "../../../../src/core/cvImport/sameWords.ts";

describe("sourceWords", () => {
  const { has } = sourceWords(
    "Employee of the Year, Riverbend\nMedia (2024)\nC++, Node.js, HTML/CSS",
  );

  test.each([
    "Riverbend Media",
    "employee of the year",
    "C++",
    "Node.js",
    "CSS",
  ])("finds %s, whatever its case, punctuation and line breaks", (value) => {
    expect(has(value)).toBe(true);
  });

  test.each([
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

describe("wordsMissingFrom", () => {
  test("counts the words that none of the others has", () => {
    expect(
      wordsMissingFrom(
        ["mentor", "Code Saturdays"],
        "Mentor, Code Saturdays (online), 2023",
      ),
    ).toEqual({ all: 5, missing: 2 });
  });
});
