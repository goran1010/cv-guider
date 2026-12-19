// Reads a folder of source texts described by a sources.json: the made-up ones in
// fixtures/sources/, or saved articles in pack-sources/ (gitignored).

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { quoteAppears, type AnalyzeResourceResult } from "@cv-guider/core";
import * as z from "zod";

const pointSchema = z.strictObject({
  point: z.string(),
  // the source's own words for it, which the guideline's quote has to come from
  passage: z.string(),
  // what the source calls most important
  main: z.boolean().default(false),
  // dated, or only for a country or industry, so the guideline has to say so
  caveat: z.boolean().default(false),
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

export type SourcePoint = z.infer<typeof pointSchema>;
export type Source = z.infer<typeof sourceSchema>;

export async function readSources(dir: string): Promise<Source[]> {
  return z
    .array(sourceSchema)
    .parse(JSON.parse(await readFile(join(dir, "sources.json"), "utf8")));
}

export interface SourceScore {
  found: SourcePoint[];
  missed: SourcePoint[];
  // advice that should have been set aside
  wrong: SourcePoint[];
  withoutCaveat: SourcePoint[];
  said: string[];
  // guidelines that match no listed point, or have no quote to match by: to be read
  unlisted: string[];
}

// Goes by the quotes, since a guideline's wording is the model's own.
export function scoreSource(
  { take, setAside, neverSays }: Source,
  {
    resource,
    guidelines,
  }: Pick<AnalyzeResourceResult, "resource" | "guidelines">,
): SourceScore {
  const matching = ({ passage }: SourcePoint) =>
    guidelines.filter(
      ({ quote }) =>
        quote !== undefined &&
        (quoteAppears(quote, passage) || quoteAppears(passage, quote)),
    );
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
        point.caveat &&
        matching(point).length > 0 &&
        matching(point).every(({ caveat }) => caveat === undefined),
    ),
    said: neverSays.filter((words) => answer.includes(words.toLowerCase())),
    unlisted: guidelines
      .filter((guideline) => !listed.has(guideline))
      .map(({ text }) => text),
  };
}
