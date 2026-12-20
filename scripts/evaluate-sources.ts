// Runs the analysis of sources with real models and checks what came out against the
// points listed for each source, for review by eye.
//   npm run evaluate-sources -- gemini:<model> groq:<model>
// Options: --sources <folder> (fixtures/sources by default; any folder with a
// sources.json), --only <file> (repeatable), --runs <n> (1 by default; answers differ
// from run to run), --part <characters> (to compare sizes for the parts of a long text).
// Writes eval-output/<run>-sources/: a .md to read and a .json with the raw replies per
// model, source and run, and summary.md.
// Prints results only, never a key.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  ANALYZE_RESOURCE_PROMPT_VERSION,
  analyzeResource,
  createLlmClient,
  modelSettings,
  newId,
  resourceSchema,
  SOURCE_PART_LIMIT,
  type AnalyzeResourceResult,
  type PartRead,
  type Resource,
} from "../src/core/index.ts";
import {
  KEY_VARIABLES,
  keyFor,
  parseCandidates,
  type Candidate,
} from "./providers.ts";
import { recordingFetch, runStep, type Reply, type Step } from "./run-step.ts";
import {
  readSources,
  scoreSource,
  type Source,
  type SourcePoint,
} from "./sources.ts";

type Analyzed = Omit<AnalyzeResourceResult, "usage" | "attempts">;

interface Run {
  source: Source;
  candidate: Candidate;
  number: number;
  step: Step<Analyzed>;
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    sources: { type: "string", default: "fixtures/sources" },
    only: { type: "string", multiple: true },
    runs: { type: "string", default: "1" },
    part: { type: "string", default: String(SOURCE_PART_LIMIT) },
  },
});

const root = join(import.meta.dirname, "..");

function toResource(source: Source, text: string): Resource {
  const { kind, title, author, published, url, file } = source;
  return resourceSchema.parse({
    id: newId("res"),
    origin: "user",
    title,
    author,
    published,
    status: "pending",
    addedAt: new Date().toISOString(),
    ...(kind === "url"
      ? { kind, url }
      : kind === "file"
        ? { kind, fileName: file }
        : { kind, content: text }),
  });
}

function list(title: string, lines: readonly string[]): string {
  return lines.length === 0
    ? ""
    : [`${title}:`, "", ...lines.map((line) => `- ${line}`)].join("\n");
}

const pointNames = (points: readonly SourcePoint[]) =>
  points.map(({ point, main }) =>
    main ? `**${point}** (the main one)` : point,
  );

function renderRun({ source, candidate, number, step }: Run): string {
  const heading = `# ${source.title}, ${candidate.provider} ${candidate.model}, run ${String(number)}`;
  const { result } = step;
  if (result === null) {
    return `${heading}\n\n${step.outcome}\n\n\`\`\`text\n${step.detail ?? ""}\n\`\`\``;
  }
  const { resource, guidelines, droppedQuotes } = result;
  const score = scoreSource(source, result);
  return [
    heading,
    list("Missed", pointNames(score.missed)),
    list("Should have been set aside", pointNames(score.wrong)),
    list("Without a caveat", pointNames(score.withoutCaveat)),
    list("On or off at first, and shouldn't be", pointNames(score.wrongStart)),
    list("Says what it must not", score.said),
    list("Not on the list, to be read", score.unlisted),
    list("Quotes that aren't in the source, taken off", droppedQuotes),
    result.parts > 1 ? `Read in ${String(result.parts)} parts.` : "",
    `## Summary\n\n${resource.summary ?? ""}`,
    `## Guidelines\n\n${guidelines
      .map(({ text, category, quote, caveat, enabled }) =>
        [
          `- **${text}** (${category}${enabled ? "" : ", off at first"})`,
          quote === undefined ? "  - no quote" : `  - "${quote}"`,
          ...(caveat === undefined ? [] : [`  - Caveat: ${caveat}`]),
        ].join("\n"),
      )
      .join("\n")}`,
    `## Set aside\n\n${(resource.ignored ?? [])
      .map(({ advice, reason }) => `- ${advice}: ${reason}`)
      .join("\n")}`,
  ]
    .filter((part) => part !== "")
    .join("\n\n");
}

function summaryRow({ source, candidate, number, step }: Run): string {
  const { result } = step;
  const score = result && scoreSource(source, result);
  const main = source.take.some((point) => point.main);
  return [
    source.file,
    `${candidate.provider} \`${candidate.model}\``,
    String(number),
    step.outcome,
    score
      ? `${String(score.found.length)} of ${String(source.take.length)}`
      : "-",
    score && main
      ? score.found.some((point) => point.main)
        ? "yes"
        : "NO"
      : "-",
    score
      ? [...score.wrong.map(({ point }) => point), ...score.said].join("; ") ||
        "none"
      : "-",
    String(score?.wrongStart.length ?? "-"),
    String(score?.unlisted.length ?? "-"),
    String(result?.droppedQuotes.length ?? "-"),
    step.seconds.toFixed(1),
    String(step.usage?.inputTokens ?? "-"),
    String(step.usage?.outputTokens ?? "-"),
  ].join(" | ");
}

async function main() {
  const candidates = parseCandidates(positionals);
  if (candidates.length === 0) {
    console.log("Usage: npm run evaluate-sources -- <provider:model>...");
    return;
  }
  const dir = resolve(root, values.sources);
  const sources = (await readSources(dir)).filter(
    ({ file }) => values.only?.includes(file) ?? true,
  );
  // the process keeps runs apart that start at the same moment
  const runId = `${new Date().toISOString().replaceAll(/[:.]/g, "-")}-${String(process.pid)}`;
  const outDir = join(root, "eval-output", `${runId}-sources`);
  await mkdir(outDir, { recursive: true });

  const analyze = async (
    source: Source,
    candidate: Candidate,
    apiKey: string,
    number: number,
  ): Promise<Run> => {
    const text = await readFile(join(dir, source.file), "utf8");
    const replies: Reply[] = [];
    let read: readonly PartRead[] = [];
    const client = createLlmClient({
      ...candidate,
      apiKey,
      settings: modelSettings(candidate.provider, candidate.model),
      fetch: recordingFetch(replies, apiKey),
    });
    const step = await runStep(
      `${source.file} ${candidate.model}`,
      replies,
      async () => {
        const { usage, attempts, ...result } = await analyzeResource(
          client,
          { resource: toResource(source, text), text },
          {
            partLimit: Number(values.part),
            read,
            onPart: (progress) => {
              read = progress.read;
            },
          },
        );
        return { result, usage, attempts };
      },
    );
    const run = {
      source,
      candidate,
      number,
      step,
    };
    const name = `${source.file}.${candidate.model.replaceAll(/[^\w.-]+/g, "-")}.${String(number)}`;
    await writeFile(
      join(outDir, `${name}.json`),
      `${JSON.stringify(run, null, 2)}\n`,
    );
    await writeFile(join(outDir, `${name}.md`), `${renderRun(run)}\n`);
    console.log(summaryRow(run));
    return run;
  };

  // quotas are per model, so models don't slow each other down
  const runs = await Promise.all(
    candidates.map(async (candidate) => {
      const apiKey = keyFor(candidate.provider);
      if (apiKey === undefined) {
        console.log(
          `${candidate.provider}: skipped, no ${KEY_VARIABLES[candidate.provider]} in .env`,
        );
        return [];
      }
      const jobs = Array.from({ length: Number(values.runs) }, (_, index) =>
        sources.map(
          (source) => () => analyze(source, candidate, apiKey, index + 1),
        ),
      ).flat();
      if (candidate.provider !== "groq") {
        return Promise.all(jobs.map((job) => job()));
      }
      // Groq's free tokens per minute fit about two sources
      const done: Run[] = [];
      for (const job of jobs) done.push(await job());
      return done;
    }),
  );

  const summary = [
    `# Sources ${runId}`,
    "",
    `Prompt ${ANALYZE_RESOURCE_PROMPT_VERSION}, sources from ${values.sources}`,
    "",
    "Source | Model | Run | Result | Points found | Main one | Wrongly taken | Wrongly on or off | Not listed | Quotes off | Seconds | Tokens in | Tokens out",
    "--- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---",
    ...runs.flat().map(summaryRow),
  ].join("\n");
  await writeFile(join(outDir, "summary.md"), `${summary}\n`);
  console.log(`\nSaved to ${outDir}`);
}

await main();
