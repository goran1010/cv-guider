import { describe, expect, test } from "vitest";
import { splitText } from "../../../../src/core/ai/splitText.ts";

function words(count: number): string[] {
  return Array.from({ length: count }, () => "word");
}

describe("splitText", () => {
  test("leaves a text that fits as it is", () => {
    expect(splitText("One.\n\nTwo.", 10)).toEqual(["One.\n\nTwo."]);
    expect(splitText("", 10)).toEqual([""]);
  });

  test("makes parts of about the same length, ending at a paragraph", () => {
    const paragraph = words(20).join(" ");
    const text = Array.from({ length: 11 }, () => paragraph).join("\n\n");

    const parts = splitText(text, 500);

    expect(parts).toHaveLength(3);
    for (const part of parts) {
      expect(part.length).toBeGreaterThan(250);
      expect(part.startsWith("word")).toBe(true);
      expect(part.endsWith(paragraph)).toBe(true);
    }
    expect(parts.join("\n\n")).toBe(text);
  });

  test.each([
    ["a line", words(100).join("\n"), /^word[\s\S]*word$/],
    ["a sentence", "It is so. ".repeat(50).trim(), /^It[\s\S]*so\.$/],
    ["a word", words(100).join(" "), /^word[\s\S]*word$/],
    ["anywhere", "x".repeat(499), /^x+$/],
  ])("without paragraphs, ends parts at %s", (_, text, whole) => {
    const parts = splitText(text, 120);

    expect(parts.length).toBeGreaterThan(3);
    for (const part of parts) {
      expect(part.length).toBeLessThanOrEqual(120);
      expect(part).toMatch(whole);
    }
    expect(parts.join("").replaceAll(/\s/g, "")).toBe(
      text.replaceAll(/\s/g, ""),
    );
  });
});
