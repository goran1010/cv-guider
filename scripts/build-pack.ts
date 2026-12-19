// Builds a candidate default guideline pack from saved source texts, for review by hand.
//   npm run build-pack -- gemini:<model>
// Options: --only <file> (repeatable), --pause <seconds> between requests.
// Reads pack-sources/sources.json and the text files it lists (both gitignored: they
// hold full articles). Writes pack-output/<run>/: candidate.json and report.md.
// Prints results only, never a key.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import {
  analyzeResource,
  ANALYZE_RESOURCE_PROMPT_VERSION,
  createLlmClient,
  guidelineSchema,
  LlmError,
  newId,
  resourceSchema,
  type AnalyzeResourceResult,
  type Guideline,
  type Resource,
} from "@cv-guider/core";
import * as z from "zod";
import { KEY_VARIABLES, keyFor, parseCandidates } from "./providers.ts";

const root = join(import.meta.dirname, "..");
const sourcesDir = join(root, "pack-sources");

const sourcesSchema = z.array(
  z.strictObject({
    file: z.string(),
    title: z.string(),
    author: z.string(),
    url: z.string(),
    published: z.string().optional(),
    // the file of the lesson that links this article
    linkedFrom: z.string().optional(),
  }),
);

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: "string", multiple: true },
    pause: { type: "string", default: "5" },
  },
});

function toDefaultPack(guideline: Guideline, resourceId: string): Guideline {
  return guidelineSchema.parse({
    ...guideline,
    origin: "default-pack",
    resourceId,
  });
}

function renderSource(
  { resource, guidelines, cut, droppedQuotes }: AnalyzeResourceResult,
  all: Resource[],
): string {
  const lesson = all.find(({ id }) => id === resource.linkedFrom);
  return [
    `## ${resource.title}`,
    "",
    [
      resource.author,
      resource.published,
      resource.kind === "url" ? resource.url : undefined,
      lesson && `linked from ${lesson.title}`,
    ]
      .filter(Boolean)
      .join(" - "),
    "",
    resource.summary ?? "",
    ...(cut ? ["", "**Only the start was read: the text is too long.**"] : []),
    "",
    ...guidelines.map(({ text, category, quote, caveat }) =>
      [
        `- **${text}** (${category})`,
        ...(quote === undefined ? ["  - no quote"] : [`  - "${quote}"`]),
        ...(caveat === undefined ? [] : [`  - Caveat: ${caveat}`]),
      ].join("\n"),
    ),
    ...(droppedQuotes.length === 0
      ? []
      : ["", "Quotes that aren't in the source, taken off:", ""]),
    ...droppedQuotes.map((quote) => `- "${quote}"`),
    "",
    "Set aside:",
    "",
    ...(resource.ignored ?? []).map(
      ({ advice, reason }) => `- ${advice}: ${reason}`,
    ),
  ].join("\n");
}

async function main() {
  const [candidate] = parseCandidates(positionals);
  if (candidate === undefined) {
    console.log("Usage: npm run build-pack -- <provider:model>");
    return;
  }
  const apiKey = keyFor(candidate.provider);
  if (apiKey === undefined) {
    console.log(`No ${KEY_VARIABLES[candidate.provider]} in .env`);
    return;
  }
  const client = createLlmClient({ ...candidate, apiKey });

  const sources = sourcesSchema.parse(
    JSON.parse(await readFile(join(sourcesDir, "sources.json"), "utf8")),
  );
  const ids = new Map(sources.map(({ file }) => [file, newId("res")]));
  const idOf = (file: string) => {
    const id = ids.get(file);
    if (id === undefined) throw new Error(`No source with the file ${file}`);
    return id;
  };
  const now = new Date().toISOString();
  const chosen = sources.filter(
    ({ file }) => values.only?.includes(file) ?? true,
  );

  const results: AnalyzeResourceResult[] = [];
  for (const [index, source] of chosen.entries()) {
    const { file, linkedFrom, ...about } = source;
    if (index > 0) await sleep(Number(values.pause) * 1000);
    const resource = resourceSchema.parse({
      ...about,
      id: idOf(file),
      kind: "url",
      origin: "default-pack",
      ...(linkedFrom === undefined ? {} : { linkedFrom: idOf(linkedFrom) }),
      status: "pending",
      addedAt: now,
    });
    const started = performance.now();
    try {
      const result = await analyzeResource(
        client,
        { resource, text: await readFile(join(sourcesDir, file), "utf8") },
        { now },
      );
      results.push({
        ...result,
        guidelines: result.guidelines.map((guideline) =>
          toDefaultPack(guideline, resource.id),
        ),
      });
      console.log(
        `${file}: ${String(result.guidelines.length)} guidelines, ${String(result.droppedQuotes.length)} quotes dropped${result.cut ? ", cut" : ""}; attempts ${String(result.attempts)}, ${((performance.now() - started) / 1000).toFixed(1)} s, tokens ${String(result.usage.inputTokens)} in, ${String(result.usage.outputTokens)} out`,
      );
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      console.log(`${file}: ${error.kind}: ${error.message}`);
    }
  }

  const outDir = join(
    root,
    "pack-output",
    `${now.replaceAll(/[:.]/g, "-")}-${candidate.provider}`,
  );
  await mkdir(outDir, { recursive: true });
  const resources = results.map(({ resource }) => resource);
  await writeFile(
    join(outDir, "candidate.json"),
    `${JSON.stringify({ resources, guidelines: results.flatMap(({ guidelines }) => guidelines) }, null, 2)}\n`,
  );
  await writeFile(
    join(outDir, "report.md"),
    [
      "# Candidate pack",
      "",
      `${candidate.provider} \`${candidate.model}\`, prompt ${ANALYZE_RESOURCE_PROMPT_VERSION}, ${now}`,
      "",
      ...results.map((result) => `${renderSource(result, resources)}\n`),
    ].join("\n"),
  );
  console.log(`\nSaved to ${outDir}`);
}

await main();
