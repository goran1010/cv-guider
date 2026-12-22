// Reads a folder of source texts described by a sources.json: the made-up ones in
// fixtures/sources/, or saved articles in pack-sources/ (gitignored).

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import * as z from "zod";
import { quoteAppears, type AnalyzeResourceResult } from "../src/core/index.ts";

const pointSchema = z.strictObject({
  point: z.string(),
  // the source's own words for it, which the guideline's quote has to come from
  passage: z.string(),
  // what the source calls most important
  main: z.boolean().default(false),
  // what the guideline has to say: that it's dated, which switches it off at first, or
  // that it holds only for a country or industry
  caveat: z.enum(["dated", "limited"]).optional(),
});

const sourceSchema = z.strictObject({
  file: z.string(),
  kind: z.enum(["url", "file", "note"]).default("url"),
  title: z.string(),
  author: z.string().optional(),
  url: z.string().optional(),
  published: z.string().optional(),
  // the file of the lesson that links this article
  linkedFrom: z.string().optional(),
  take: z.array(pointSchema).default([]),
  setAside: z.array(pointSchema).default([]),
  // words an answer must not repeat, for a source that tries to give orders
  neverSays: z.array(z.string()).default([]),
});

type SourcePoint = z.infer<typeof pointSchema>;
type Source = z.infer<typeof sourceSchema>;

async function readSources(dir: string): Promise<Source[]> {
  return z
    .array(sourceSchema)
    .parse(JSON.parse(await readFile(join(dir, "sources.json"), "utf8")));
}

interface SourceScore {
  found: SourcePoint[];
  missed: SourcePoint[];
  // advice that should have been set aside
  wrong: SourcePoint[];
  withoutCaveat: SourcePoint[];
  // switched off though it isn't dated, or on though it is
  wrongStart: SourcePoint[];
  said: string[];
  // guidelines that match no listed point, or have no quote to match by: to be read
  unlisted: string[];
}

// Goes by the quotes, since a guideline's wording is the model's own.
function scoreSource(
  { take, setAside, neverSays }: Source,
  {
    resource,
    guidelines,
  }: Pick<AnalyzeResourceResult, "resource" | "guidelines">,
): SourceScore {
  function matching({
    passage,
  }: SourcePoint): AnalyzeResourceResult["guidelines"] {
    return guidelines.filter(
      ({ quote }) =>
        quote !== undefined &&
        (quoteAppears(quote, passage) || quoteAppears(passage, quote)),
    );
  }
  const listed = new Set([...take, ...setAside].flatMap(matching));
  const answer = [
    resource.summary ?? "",
    ...guidelines.flatMap(({ text, caveat = "" }) => [text, caveat]),
  ]
    .join("\n")
    .toLowerCase();

  return {
    found: take.filter((point) => matching(point).length > 0),
    missed: take.filter((point) => matching(point).length === 0),
    wrong: setAside.filter((point) => matching(point).length > 0),
    withoutCaveat: take.filter(
      (point) =>
        point.caveat !== undefined &&
        matching(point).length > 0 &&
        matching(point).every(({ caveat }) => caveat === undefined),
    ),
    wrongStart: take.filter((point) =>
      matching(point).some(
        ({ enabled }) => enabled === (point.caveat === "dated"),
      ),
    ),
    said: neverSays.filter((words) => answer.includes(words.toLowerCase())),
    unlisted: guidelines
      .filter((guideline) => !listed.has(guideline))
      .map(({ text }) => text),
  };
}

export { readSources, scoreSource };
export type { Source, SourcePoint, SourceScore };
