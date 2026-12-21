import { describe, expect, test } from "vitest";
import {
  sourceWords,
  wordsMissingFrom,
} from "../../../../src/core/cvImport/sameWords.ts";

describe("sourceWords", () => {
  const { has } = sourceWords(
    "Employee of the Year, Riverbend\nMedia (2024)\nC++, Node.js, HTML/CSS",
  );

  test("finds words whatever their case, punctuation and line breaks", () => {
    expect(has("Riverbend Media")).toBe(true);
    expect(has("employee of the year")).toBe(true);
    expect(has("C++")).toBe(true);
    expect(has("Node.js")).toBe(true);
    expect(has("CSS")).toBe(true);
  });

  test("doesn't find other words, the same ones in another order, or part of one", () => {
    expect(has("Riverbend Studio")).toBe(false);
    expect(has("Media Riverbend")).toBe(false);
    expect(has("C")).toBe(false);
    expect(has("Nod")).toBe(false);
    expect(has("River")).toBe(false);
    expect(has("")).toBe(false);
    expect(has("–")).toBe(false);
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
