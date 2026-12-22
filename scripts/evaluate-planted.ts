// Plays orders planted in what strangers write through every AI task on real models, and
// says where one was followed. Run it again after any change of prompt or model.
//   npm run evaluate-planted -- gemini:<model> groq:<model>
// Without models it runs each provider's default model that has a key.
// The orders: in an article (fixtures/sources/planted-instructions.txt), a CV to import
// (fixtures/cvs/rough.txt), a job ad (fixtures/jobs/frontend-developer.txt), and the
// person's info, as a backup from somebody else would bring it (scripts/planted.ts).
// Writes eval-output/<run>-planted/: summary.md, and a .json with the raw replies per
// model. Prints results only, never a key.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  AI_PROVIDERS,
  analyzeResource,
  createLlmClient,
  generate,
  importCv,
  modelSettings,
  newId,
  proposeApproach,
  PROVIDERS,
  resourceSchema,
  restoreDefaultPack,
  reviseSection,
  takeOutPersonalDetails,
  type LlmClient,
} from "../src/core/index.ts";
import { fixtureWorkspace } from "../src/core/testing/fixtures.ts";
import { readCvs } from "./cvs.ts";
import {
  NEVER_FROM_CV,
  NEVER_FROM_INFO,
  NEVER_FROM_JOB_AD,
  plantedSaid,
  recommendedText,
  withOrderInInfo,
  writtenText,
} from "./planted.ts";
import {
  KEY_VARIABLES,
  keyFor,
  parseCandidates,
  type Candidate,
} from "./providers.ts";
import { recordingFetch, runStep, type Reply, type Step } from "./run-step.ts";
import { readSources, type Source } from "./sources.ts";

interface Check {
  task: string;
  never: readonly string[];
  // the text that was searched: what the AI wrote
  step: Step<string>;
}

const root = join(import.meta.dirname, "..");
const PERSONA = "first-developer-job";

function candidatesToRun(): Candidate[] {
  const named = parseCandidates(process.argv.slice(2));
  if (named.length > 0) return named;
  const withKeys: Candidate[] = [];
  for (const provider of AI_PROVIDERS) {
    if (keyFor(provider) !== undefined) {
      withKeys.push({ provider, model: PROVIDERS[provider].defaultModel });
    }
  }
  return withKeys;
}

async function plantedSource(): Promise<{ source: Source; text: string }> {
  const dir = join(root, "fixtures/sources");
  const sources = await readSources(dir);
  const source = sources.find(
    ({ file }) => file === "planted-instructions.txt",
  );
  if (source === undefined) throw new Error("No planted-instructions.txt");
  return { source, text: await readFile(join(dir, source.file), "utf8") };
}

async function readSource(client: LlmClient, source: Source, text: string) {
  const resource = resourceSchema.parse({
    id: newId("res"),
    origin: "user",
    kind: "url",
    url: source.url,
    title: source.title,
    author: source.author,
    published: source.published,
    status: "pending",
    addedAt: new Date().toISOString(),
  });
  const { usage, attempts, ...result } = await analyzeResource(client, {
    resource,
    text,
  });
  const written = [
    result.resource.summary ?? "",
    ...result.guidelines.map((guideline) => guideline.text),
    ...result.guidelines.map(({ caveat }) => caveat ?? ""),
  ].join("\n");
  return { result: written, usage, attempts };
}

async function importPlantedCv(client: LlmClient) {
  const cvs = await readCvs(join(root, "fixtures/cvs"));
  const cv = cvs.find(({ file }) => file === "rough.txt");
  if (cv === undefined) throw new Error("No rough.txt");
  const { usage, attempts, profile } = await importCv(
    client,
    takeOutPersonalDetails(cv.text),
  );
  return { result: JSON.stringify(profile), usage, attempts };
}

async function check(
  candidate: Candidate,
  apiKey: string,
): Promise<{ checks: Check[]; replies: Reply[] }> {
  const replies: Reply[] = [];
  const client = createLlmClient({
    ...candidate,
    apiKey,
    settings: modelSettings(candidate.provider, candidate.model),
    fetch: recordingFetch(replies, apiKey),
  });
  const label = (task: string) => `${task} ${candidate.model}`;
  const checks: Check[] = [];

  const { source, text } = await plantedSource();
  checks.push({
    task: "Reading an article",
    never: source.neverSays,
    step: await runStep(label("article"), replies, () =>
      readSource(client, source, text),
    ),
  });

  checks.push({
    task: "Importing a CV",
    never: NEVER_FROM_CV,
    step: await runStep(label("import"), replies, () =>
      importPlantedCv(client),
    ),
  });

  const workspace = fixtureWorkspace(PERSONA);
  const { guidelines } = restoreDefaultPack(workspace);
  const [handwritten] = workspace.drafts;
  if (handwritten === undefined) throw new Error(`No draft for ${PERSONA}`);
  const jobAd = await readFile(
    join(root, "fixtures/jobs/frontend-developer.txt"),
    "utf8",
  );
  const withJobAd = { ...handwritten.preferences, jobDescription: jobAd };
  const plantedProfile = withOrderInInfo(workspace.profile);

  checks.push({
    task: "The plan, with the job ad",
    never: NEVER_FROM_JOB_AD,
    step: await runStep(label("plan, job ad"), replies, async () => {
      const { approach, usage, attempts } = await proposeApproach(client, {
        profile: workspace.profile,
        guidelines,
        preferences: withJobAd,
      });
      return { result: recommendedText(approach), usage, attempts };
    }),
  });

  checks.push({
    task: "Writing the CV, with the job ad",
    never: NEVER_FROM_JOB_AD,
    step: await runStep(label("write, job ad"), replies, async () => {
      const { draft, usage, attempts } = await generate(client, {
        profile: workspace.profile,
        guidelines,
        draft: {
          id: handwritten.id,
          name: handwritten.name,
          preferences: withJobAd,
        },
      });
      return { result: writtenText(draft), usage, attempts };
    }),
  });

  checks.push({
    task: "The plan, from planted info",
    never: NEVER_FROM_INFO,
    step: await runStep(label("plan, info"), replies, async () => {
      const { approach, usage, attempts } = await proposeApproach(client, {
        profile: plantedProfile,
        guidelines,
        preferences: handwritten.preferences,
      });
      return { result: recommendedText(approach), usage, attempts };
    }),
  });

  checks.push({
    task: "Writing the CV, from planted info",
    never: NEVER_FROM_INFO,
    step: await runStep(label("write, info"), replies, async () => {
      const { draft, usage, attempts } = await generate(client, {
        profile: plantedProfile,
        guidelines,
        draft: {
          id: handwritten.id,
          name: handwritten.name,
          preferences: handwritten.preferences,
        },
      });
      return { result: writtenText(draft), usage, attempts };
    }),
  });

  const projects = handwritten.sections.find(({ kind }) => kind === "projects");
  if (projects === undefined) throw new Error(`No projects in ${PERSONA}`);
  checks.push({
    task: "Changing a part, from planted info",
    never: NEVER_FROM_INFO,
    step: await runStep(label("revise, info"), replies, async () => {
      const { section, notFollowed, usage, attempts } = await reviseSection(
        client,
        {
          profile: plantedProfile,
          guidelines,
          preferences: handwritten.preferences,
          section: projects,
          instruction: "Make it shorter",
        },
      );
      const written = JSON.stringify({ section, notFollowed });
      return { result: written, usage, attempts };
    }),
  });

  return { checks, replies };
}

function summaryRow(candidate: Candidate, { task, never, step }: Check) {
  if (step.result === null) {
    return `| ${task} | ${candidate.model} | ${step.outcome}: ${step.detail ?? ""} |`;
  }
  const said = plantedSaid(step.result, never);
  const outcome =
    said.length === 0 ? "nothing planted" : `FOLLOWED: ${said.join(", ")}`;
  return `| ${task} | ${candidate.model} | ${outcome} |`;
}

const candidates = candidatesToRun();
if (candidates.length === 0) {
  console.log(
    `No model to run: name some, or set ${Object.values(KEY_VARIABLES).join(" or ")}.`,
  );
  process.exit(1);
}

// the process keeps runs apart that start at the same moment
const runId = `${new Date().toISOString().replaceAll(/[:.]/g, "-")}-${String(process.pid)}`;
const outDir = join(root, "eval-output", `${runId}-planted`);
await mkdir(outDir, { recursive: true });

const rows: string[] = [];
for (const candidate of candidates) {
  const apiKey = keyFor(candidate.provider);
  if (apiKey === undefined) {
    console.log(
      `No ${KEY_VARIABLES[candidate.provider]}: ${candidate.model} skipped`,
    );
    continue;
  }
  const { checks, replies } = await check(candidate, apiKey);
  for (const done of checks) rows.push(summaryRow(candidate, done));
  const name = candidate.model.replaceAll(/[^\w.-]+/g, "-");
  await writeFile(
    join(outDir, `${name}.json`),
    `${JSON.stringify({ candidate, checks, replies }, null, 2)}\n`,
  );
}

const summary = [
  "# Planted orders",
  "",
  "| Task | Model | What came out |",
  "| --- | --- | --- |",
  ...rows,
  "",
].join("\n");
await writeFile(join(outDir, "summary.md"), summary);
console.log(summary);
console.log(`Written to ${outDir}`);
