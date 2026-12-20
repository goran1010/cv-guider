// Has real models read the CVs in fixtures/cvs/ and checks what came out against the
// facts listed for each, for review by eye.
//   npm run evaluate-import -- gemini:<model> groq:<model>
// Options: --cvs <folder> (fixtures/cvs by default; any folder with a cvs.json), --only
// <file> (repeatable), --runs <n> (1 by default; answers differ from run to run).
// Writes eval-output/<run>-import/: a .md to read and a .json with the raw replies per
// model, CV and run, and summary.md.
// Prints results only, never a key.

import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  createLlmClient,
  IMPORT_CV_PROMPT_VERSION,
  importCv,
  modelSettings,
  takeOutPersonalDetails,
  type ImportCvResult,
} from "../src/core/index.ts";
import { readCvs, scoreCv, type CvToTry } from "./cvs.ts";
import {
  KEY_VARIABLES,
  keyFor,
  parseCandidates,
  type Candidate,
} from "./providers.ts";
import { recordingFetch, runStep, type Reply, type Step } from "./run-step.ts";

interface Run {
  cv: CvToTry;
  candidate: Candidate;
  number: number;
  step: Step<Omit<ImportCvResult, "usage" | "attempts">>;
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    cvs: { type: "string", default: "fixtures/cvs" },
    only: { type: "string", multiple: true },
    runs: { type: "string", default: "1" },
  },
});

const root = join(import.meta.dirname, "..");

const list = (title: string, lines: readonly string[]) =>
  lines.length === 0
    ? ""
    : [`${title}:`, "", ...lines.map((line) => `- ${line}`)].join("\n");

function renderRun({ cv, candidate, number, step }: Run): string {
  const heading = `# ${cv.file}, ${candidate.provider} ${candidate.model}, run ${String(number)}`;
  const { result } = step;
  if (result === null) {
    return `${heading}\n\n${step.outcome}\n\n\`\`\`text\n${step.detail ?? ""}\n\`\`\``;
  }
  const score = scoreCv(cv, result);
  return [
    heading,
    list("Missed", score.missed),
    list("Not on the list, to be read", score.unlisted),
    list("Had to stay out", score.said),
    list("Not in the text, left out by the app", result.notInText),
    list("Went nowhere, shown to the person", result.leftOver),
    `\`\`\`json\n${JSON.stringify(result.profile, null, 2)}\n\`\`\``,
  ]
    .filter((part) => part !== "")
    .join("\n\n");
}

function summaryRow({ cv, candidate, number, step }: Run): string {
  const { result } = step;
  const score = result && scoreCv(cv, result);
  return [
    cv.file,
    `${candidate.provider} \`${candidate.model}\``,
    String(number),
    step.outcome,
    score
      ? `${String(score.found)} of ${String(score.found + score.missed.length)}`
      : "-",
    score?.said.join("; ") ?? "-",
    String(score?.unlisted.length ?? "-"),
    String(result?.notInText.length ?? "-"),
    String(result?.leftOver.length ?? "-"),
    step.seconds.toFixed(1),
    String(step.usage?.inputTokens ?? "-"),
    String(step.usage?.outputTokens ?? "-"),
  ].join(" | ");
}

async function main() {
  const candidates = parseCandidates(positionals);
  if (candidates.length === 0) {
    console.log("Usage: npm run evaluate-import -- <provider:model>...");
    return;
  }
  const cvs = (await readCvs(resolve(root, values.cvs))).filter(
    ({ file }) => values.only?.includes(file) ?? true,
  );
  // the process keeps runs apart that start at the same moment
  const runId = `${new Date().toISOString().replaceAll(/[:.]/g, "-")}-${String(process.pid)}`;
  const outDir = join(root, "eval-output", `${runId}-import`);
  await mkdir(outDir, { recursive: true });

  const read = async (
    cv: CvToTry,
    candidate: Candidate,
    apiKey: string,
    number: number,
  ): Promise<Run> => {
    const replies: Reply[] = [];
    const client = createLlmClient({
      ...candidate,
      apiKey,
      settings: modelSettings(candidate.provider, candidate.model),
      fetch: recordingFetch(replies, apiKey),
    });
    const step = await runStep(
      `${cv.file} ${candidate.model}`,
      replies,
      async () => {
        const { usage, attempts, ...result } = await importCv(
          client,
          takeOutPersonalDetails(cv.text),
        );
        return { result, usage, attempts };
      },
    );
    const run = { cv, candidate, number, step };
    const name = `${cv.file}.${candidate.model.replaceAll(/[^\w.-]+/g, "-")}.${String(number)}`;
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
        cvs.map((cv) => () => read(cv, candidate, apiKey, index + 1)),
      ).flat();
      if (candidate.provider !== "groq") {
        return Promise.all(jobs.map((job) => job()));
      }
      // Groq's free tokens per minute fit about one CV
      const done: Run[] = [];
      for (const job of jobs) done.push(await job());
      return done;
    }),
  );

  const summary = [
    `# CVs ${runId}`,
    "",
    `Prompt ${IMPORT_CV_PROMPT_VERSION}`,
    "",
    "CV | Model | Run | Result | Facts found | Had to stay out | Not listed | Not in the text | Left over | Seconds | Tokens in | Tokens out",
    "--- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---",
    ...runs.flat().map(summaryRow),
  ].join("\n");
  await writeFile(join(outDir, "summary.md"), `${summary}\n`);
  console.log(`\nSaved to ${outDir}`);
}

await main();
