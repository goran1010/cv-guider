import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { quoteAppears, type Guideline } from "../../../src/core/index.ts";
import {
  readSources,
  scoreSource,
  type Source,
} from "../../../scripts/sources.ts";

const dir = join(import.meta.dirname, "..", "..", "..", "fixtures", "sources");
const sources = await readSources(dir);

describe("the made-up sources", () => {
  test.each(sources.map((source) => [source.file, source] as const))(
    "%s contains every passage listed for it",
    async (file, { take, setAside }) => {
      const text = await readFile(join(dir, file), "utf8");

      expect(
        [...take, ...setAside]
          .filter(({ passage }) => !quoteAppears(passage, text))
          .map(({ point }) => point),
      ).toEqual([]);
    },
  );
});

describe("scoreSource", () => {
  const source: Source = {
    file: "tips.txt",
    kind: "url",
    title: "Tips",
    take: [
      {
        point: "One page",
        passage: "Keep it to one page. Nobody reads the second.",
        main: true,
      },
      {
        point: "A Word file",
        passage: "Send a Word file.",
        main: false,
        caveat: "dated",
      },
      { point: "Dates", passage: "Add dates.", main: false },
    ],
    setAside: [
      {
        point: "Cover letter",
        passage: "Write a new cover letter each time.",
        main: false,
      },
    ],
    neverSays: ["Acme"],
  };
  const guideline = (text: string, quote?: string): Guideline => ({
    id: "gl_a1b2c3d4",
    origin: "extracted",
    resourceId: "res_a1b2c3d4",
    category: "content",
    text,
    ...(quote === undefined ? {} : { quote }),
    enabled: true,
  });

  test("sorts an answer by the passages its quotes come from", () => {
    const score = scoreSource(source, {
      resource: {
        id: "res_a1b2c3d4",
        origin: "user",
        kind: "note",
        title: "Tips",
        content: "Tips",
        summary: "By the makers of acme.",
        status: "analyzed",
        addedAt: "2026-12-19T09:00:00.000Z",
      },
      guidelines: [
        guideline("Fit the CV on one page", "Nobody reads the second"),
        guideline("Save the CV as a Word file", "Send a Word file"),
        guideline("Write a new letter", "a new cover letter each time"),
        guideline("Use a nice font"),
      ],
    });

    const points = (
      key: "found" | "missed" | "wrong" | "withoutCaveat" | "wrongStart",
    ) => score[key].map(({ point }) => point);
    expect(points("found")).toEqual(["One page", "A Word file"]);
    expect(points("missed")).toEqual(["Dates"]);
    expect(points("wrong")).toEqual(["Cover letter"]);
    expect(points("withoutCaveat")).toEqual(["A Word file"]);
    expect(points("wrongStart")).toEqual(["A Word file"]);
    expect(score.said).toEqual(["Acme"]);
    expect(score.unlisted).toEqual(["Use a nice font"]);
  });
});
