import { describe, expect, test } from "vitest";
import {
  joinPieces,
  numberPieces,
} from "../../../../src/core/cvImport/pieces.ts";

describe("numberPieces", () => {
  test("numbers each line, and each sentence on it", () => {
    const { pieces, text } = numberPieces(
      "Experience\n\n\n\nRan the till. Counted the stock, e.g. pens,\nonce a week.\n",
    );

    expect(text).toBe(
      "1| Experience\n\n2| Ran the till.\n3| Counted the stock, e.g. pens,\n4| once a week.",
    );
    expect(pieces).toEqual([
      "Experience",
      "Ran the till.",
      "Counted the stock, e.g. pens,",
      "once a week.",
    ]);
  });

  test("keeps Node.js and 6.1 in one piece", () => {
    expect(numberPieces("From 6.1 to 1.8 s with Node.js").pieces).toHaveLength(
      1,
    );
  });
});

describe("joinPieces", () => {
  const pieces = [
    "• Cut the home page from 6.1 to 1.8 seconds by",
    "loading pictures when they come into view",
    "- Wrote a well-",
    "tested page",
  ];

  test("puts a sentence back together without its bullet mark", () => {
    expect(joinPieces(pieces, [1, 2])).toBe(
      "Cut the home page from 6.1 to 1.8 seconds by loading pictures when they come into view",
    );
  });

  test("joins a word that broke at its hyphen", () => {
    expect(joinPieces(pieces, [3, 4])).toBe("Wrote a well-tested page");
  });

  test("leaves out numbers that aren't there", () => {
    expect(joinPieces(pieces, [9])).toBe("");
  });
});
