// Runs the AI steps on the fixture personas with real models, for review by eye: an
// approach, then a draft written with every recommendation accepted.
//   npm run evaluate -- gemini:<model> groq:<model>
// Options: --persona <name> (repeatable; all by default), --job <file> (a job ad to put
// in the preferences), --guideline <text> (repeatable; added as the person's own),
// --only approach|draft|revise (a draft then has no approach; revise runs the instructions
// in scripts/revisions.ts on the hand-written drafts), --mode json_schema|json_object,
// --reasoning-effort low|medium|high, --max-tokens <n> (the preset's settings by default).
// Models run side by side; a model that's out of quota for the minute is waited for.
// Writes eval-output/<run>/: a .md to read and a .json with the raw replies per persona
// and model, the hand-written drafts for comparison, and summary.md.
// Prints results only, never a key.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import {
  createLlmClient,
  cvToMarkdown,
  generate,
  GENERATE_PROMPT_VERSION,
  LlmError,
  mergeCv,
  modelSettings,
  profileItemNames,
  proposeApproach,
  restoreDefaultPack,
  reviseSection,
  REVISE_SECTION_PROMPT_VERSION,
  PROPOSE_APPROACH_PROMPT_VERSION,
  REASONING_EFFORTS,
  styleCheck,
  type CvApproach,
  type CvDraft,
  type DraftSection,
  type FactWarning,
  type StyleWarning,
  newId,
  type Guideline,
  type ModelSettings,
  type Profile,
  type ReviseSectionResult,
  type TokenUsage,
} from "@cv-guider/core";
import {
  FIXTURE_PERSONAS,
  fixtureWorkspace,
  type FixturePersona,
} from "../packages/core/src/testing/fixtures.ts";
import {
  KEY_VARIABLES,
  keyFor,
  parseCandidates,
  parseMode,
  redact,
  type Candidate,
} from "./providers.ts";
import { REVISIONS } from "./revisions.ts";

const MAX_WAITS = 8;
const LONGEST_WAIT_SECONDS = 90;
const OVERLOAD_WAIT_SECONDS = 10;

interface Reply {
  status: number;
  limits: Record<string, string>;
  content: unknown;
}

interface Step<Result> {
  outcome: string;
  detail: string | null;
  // of the last try, without the waiting before it
  seconds: number;
  attempts: number | null;
  usage: TokenUsage | null;
  result: Result | null;
  replies: Reply[];
}

type Revised = Pick<
  ReviseSectionResult,
  "section" | "notFollowed" | "warnings"
>;

interface Revision {
  instruction: string;
  before: DraftSection;
  step: Step<Revised>;
}

interface Run {
  persona: FixturePersona;
  candidate: Candidate;
  settings: ModelSettings;
  approach: Step<CvApproach> | null;
  draft: Step<{
    draft: CvDraft;
    warnings: FactWarning[];
    style: StyleWarning[];
  }> | null;
  revisions: Revision[];
}

function isPersona(value: string): value is FixturePersona {
  return (FIXTURE_PERSONAS as readonly string[]).includes(value);
}

function warningLines(
  warnings: readonly (FactWarning | StyleWarning)[],
): string[] {
  return warnings.length === 0
    ? ["no warnings"]
    : warnings.map(
        ({ path, message }) => `- \`${path.join(".")}\`: ${message}`,
      );
}

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

// the model's own output when the reply is a chat completion, else the whole body
function replyContent(text: string): unknown {
  const body = parsed(text);
  const choices = field(body, "choices");
  const content = Array.isArray(choices)
    ? field(field(choices[0], "message"), "content")
    : undefined;
  return typeof content === "string" ? parsed(content) : body;
}

function recordingFetch(replies: Reply[], apiKey: string): typeof fetch {
  return async (input, init) => {
    const response = await fetch(input, init);
    const text = redact(await response.clone().text(), apiKey);
    replies.push({
      status: response.status,
      limits: Object.fromEntries(
        [...response.headers].filter(([name]) => name.includes("ratelimit")),
      ),
      content: replyContent(text),
    });
    return response;
  };
}

function waitFor({ kind, retryAfterSeconds }: LlmError): number | null {
  if (kind === "provider") return OVERLOAD_WAIT_SECONDS;
  return kind === "rate-limit" &&
    retryAfterSeconds !== undefined &&
    retryAfterSeconds <= LONGEST_WAIT_SECONDS
    ? retryAfterSeconds + 1
    : null;
}

async function runStep<Result>(
  label: string,
  replies: Reply[],
  task: () => Promise<{ result: Result; usage: TokenUsage; attempts: number }>,
): Promise<Step<Result>> {
  for (let waits = 0; ; waits++) {
    const started = performance.now();
    const seconds = () => (performance.now() - started) / 1000;
    try {
      const done = await task();
      const step = { ...done, seconds: seconds(), replies };
      return { ...step, outcome: "ok", detail: null };
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      const wait = waitFor(error);
      if (wait === null || waits === MAX_WAITS) {
        return {
          outcome: error.kind,
          detail: error.detail ?? error.message,
          seconds: seconds(),
          attempts: null,
          usage: null,
          result: null,
          replies,
        };
      }
      const numbers = /Limit \d+.*?Requested \d+/.exec(error.detail ?? "");
      console.log(
        `${label}: ${error.kind}, waiting ${String(wait)} s${numbers ? ` (${numbers[0]})` : ""}`,
      );
      await sleep(wait * 1000);
    }
  }
}

function allAccepted(approach: CvApproach): CvApproach {
  return {
    ...approach,
    recommendations: approach.recommendations.map((recommendation) => ({
      ...recommendation,
      decision: "accepted",
    })),
  };
}

async function evaluate(
  persona: FixturePersona,
  candidate: Candidate,
  apiKey: string,
  settings: ModelSettings,
  jobDescription: string | undefined,
  guidelines: Guideline[],
): Promise<Run> {
  const { profile, drafts } = fixtureWorkspace(persona);
  const [handwritten] = drafts;
  if (handwritten === undefined) throw new Error(`No draft for ${persona}`);
  const { id, name } = handwritten;
  const preferences = {
    ...handwritten.preferences,
    ...(jobDescription === undefined ? {} : { jobDescription }),
  };
  const label = `${persona} ${candidate.model}`;
  const clientWith = (replies: Reply[]) =>
    createLlmClient({
      ...candidate,
      apiKey,
      settings,
      fetch: recordingFetch(replies, apiKey),
    });

  const run: Run = {
    persona,
    candidate,
    settings,
    approach: null,
    draft: null,
    revisions: [],
  };
  if (values.only === "revise") {
    for (const { section: at, instruction } of REVISIONS[persona]) {
      const before = handwritten.sections[at];
      if (before === undefined) throw new Error(`No section ${String(at)}`);
      const replies: Reply[] = [];
      const step = await runStep(`${label} revise`, replies, async () => {
        const { section, notFollowed, warnings, ...rest } = await reviseSection(
          clientWith(replies),
          { profile, guidelines, preferences, section: before, instruction },
        );
        const revised = {
          section,
          warnings,
          ...(notFollowed === undefined ? {} : { notFollowed }),
        };
        return { result: revised, ...rest };
      });
      run.revisions.push({ instruction, before, step });
    }
    return run;
  }
  if (values.only !== "draft") {
    const replies: Reply[] = [];
    run.approach = await runStep(`${label} approach`, replies, async () => {
      const { approach, ...rest } = await proposeApproach(clientWith(replies), {
        profile,
        guidelines,
        preferences,
      });
      return { result: approach, ...rest };
    });
    if (run.approach.result === null) return run;
  }
  if (values.only === "approach") return run;
  const approach = run.approach?.result;
  const replies: Reply[] = [];
  run.draft = await runStep(`${label} draft`, replies, async () => {
    const { draft, warnings, ...rest } = await generate(clientWith(replies), {
      profile,
      guidelines,
      draft: {
        id,
        name,
        preferences,
        ...(approach ? { approach: allAccepted(approach) } : {}),
      },
    });
    const style = styleCheck(draft, profile);
    return { result: { draft, warnings, style }, ...rest };
  });
  return run;
}

function bulletCount({ sections }: CvDraft): number {
  return sections.reduce(
    (count, section) =>
      section.kind === "skills" || section.kind === "languages"
        ? count
        : count +
          section.items.reduce((sum, { bullets }) => sum + bullets.length, 0),
    0,
  );
}

function renderApproach(
  { recommendations, conflicts, missingInfo }: CvApproach,
  profile: Profile,
  guidelines: Guideline[],
): string {
  const quoted = (ids: string[]) =>
    ids.map((id) => {
      const guideline = guidelines.find((entry) => entry.id === id);
      return guideline ? `"${guideline.text}" (${guideline.origin})` : id;
    });
  const names = profileItemNames(profile);
  return [
    "## Approach",
    "",
    ...recommendations.flatMap(({ text, basis }, index) => [
      `${String(index + 1)}. ${text}`,
      ...[
        ...quoted(basis.guidelineIds),
        ...(basis.preferences ? ["the preferences"] : []),
        ...(basis.general ? ["general knowledge"] : []),
      ].map((source) => `   - ${source}`),
    ]),
    "",
    "Conflicts:",
    "",
    ...(conflicts.length === 0 ? ["none"] : []),
    ...conflicts.flatMap(({ description, suggestion, guidelineIds }) => [
      `- ${description} -> ${suggestion}`,
      ...quoted(guidelineIds).map((source) => `  - ${source}`),
    ]),
    "",
    "Missing information:",
    "",
    ...(missingInfo.length === 0 ? ["none"] : []),
    ...missingInfo.map(
      ({ question, profileItemId }) =>
        `- ${question}${profileItemId === undefined ? "" : ` (${names.get(profileItemId) ?? profileItemId})`}`,
    ),
  ].join("\n");
}

function renderFailure(title: string, step: Step<unknown>): string {
  return `## ${title}\n\n${step.outcome}\n\n\`\`\`text\n${step.detail ?? ""}\n\`\`\``;
}

function renderSection(section: DraftSection, profile: Profile): string {
  const names = profileItemNames(profile);
  const named = (id: string) => `- ${names.get(id) ?? id}`;
  const title = section.title === undefined ? "" : ` "${section.title}"`;
  const items =
    section.kind === "skills"
      ? section.groups.map(
          ({ profileItemId, items }) =>
            `${named(profileItemId)}: ${items.join(", ")}`,
        )
      : section.kind === "languages"
        ? section.items.map(({ profileItemId }) => named(profileItemId))
        : section.items.flatMap(({ profileItemId, bullets }) => [
            named(profileItemId),
            ...bullets.map((bullet) => `  - ${bullet}`),
          ]);
  return [`${section.kind}${title}`, "", ...items].join("\n");
}

function renderRevision(
  { instruction, before, step }: Revision,
  profile: Profile,
): string {
  if (step.result === null) return renderFailure(instruction, step);
  const { section, notFollowed, warnings } = step.result;
  return [
    `## ${instruction}`,
    `Before: ${renderSection(before, profile)}`,
    `After: ${renderSection(section, profile)}`,
    `Not followed: ${notFollowed ?? "-"}`,
    warningLines(warnings).join("\n"),
  ].join("\n\n");
}

function renderRun(run: Run, guidelines: Guideline[]): string {
  const { profile } = fixtureWorkspace(run.persona);
  const { approach, draft, revisions } = run;
  return [
    `# ${run.persona}, ${run.candidate.provider} ${run.candidate.model}`,
    ...(approach === null
      ? []
      : [
          approach.result === null
            ? renderFailure("Approach", approach)
            : renderApproach(approach.result, profile, guidelines),
        ]),
    ...(draft === null
      ? []
      : draft.result === null
        ? [renderFailure("Draft", draft)]
        : [
            "## Draft",
            cvToMarkdown(mergeCv(draft.result.draft, profile)),
            [
              "## Fact check",
              "",
              ...warningLines(draft.result.warnings),
              "",
              "## Style check",
              "",
              ...warningLines(draft.result.style),
            ].join("\n"),
          ]),
    ...revisions.map((revision) => renderRevision(revision, profile)),
  ].join("\n\n");
}

function summaryRows({
  persona,
  candidate,
  approach,
  draft,
  revisions,
}: Run): string[] {
  const row = (name: string, step: Step<unknown>, size: string) =>
    [
      persona,
      `${candidate.provider} \`${candidate.model}\``,
      name,
      step.outcome,
      size,
      String(step.attempts ?? "-"),
      step.seconds.toFixed(1),
      String(step.usage?.inputTokens ?? "-"),
      String(step.usage?.outputTokens ?? "-"),
    ].join(" | ");
  const counts = approach?.result;
  const drafted = draft?.result;
  return [
    ...(approach === null
      ? []
      : [
          row(
            "approach",
            approach,
            counts
              ? `${String(counts.recommendations.length)} recommendations, ${String(counts.conflicts.length)} conflicts, ${String(counts.missingInfo.length)} questions`
              : "-",
          ),
        ]),
    ...(draft === null
      ? []
      : [
          row(
            "draft",
            draft,
            drafted
              ? `${String(bulletCount(drafted.draft))} bullets, ${String(drafted.warnings.length)} fact and ${String(drafted.style.length)} style warnings`
              : "-",
          ),
        ]),
    ...revisions.map(({ instruction, step }) =>
      row(
        "revise",
        step,
        `${instruction}: ${step.result === null ? "-" : `${String(step.result.warnings.length)} warnings`}`,
      ),
    ),
  ];
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    persona: { type: "string", multiple: true },
    job: { type: "string" },
    guideline: { type: "string", multiple: true, default: [] },
    only: { type: "string" },
    mode: { type: "string" },
    "reasoning-effort": { type: "string" },
    "max-tokens": { type: "string" },
  },
});

function settingsOverrides(): Partial<ModelSettings> {
  const mode = parseMode(values.mode);
  const reasoningEffort = REASONING_EFFORTS.find(
    (effort) => effort === values["reasoning-effort"],
  );
  if (values["reasoning-effort"] !== undefined && !reasoningEffort) {
    throw new Error(
      `--reasoning-effort must be one of ${REASONING_EFFORTS.join(", ")}`,
    );
  }
  return {
    ...(mode === undefined ? {} : { mode }),
    ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
    ...(values["max-tokens"] === undefined
      ? {}
      : { maxOutputTokens: Number(values["max-tokens"]) }),
  };
}

async function main() {
  const candidates = parseCandidates(positionals);
  if (candidates.length === 0) {
    console.log(
      "Usage: npm run evaluate -- <provider:model>... [--persona <name>]",
    );
    return;
  }
  if (!["approach", "draft", "revise", undefined].includes(values.only)) {
    throw new Error("--only must be approach, draft or revise");
  }
  const overrides = settingsOverrides();
  const personas = (values.persona ?? [...FIXTURE_PERSONAS]).map((persona) => {
    if (!isPersona(persona)) {
      throw new Error(
        `--persona must be one of ${FIXTURE_PERSONAS.join(", ")}`,
      );
    }
    return persona;
  });
  const guidelines: Guideline[] = [
    ...restoreDefaultPack(fixtureWorkspace("graduate")).guidelines,
    ...values.guideline.map((text): Guideline => ({
      id: newId("gl"),
      text,
      category: "other",
      origin: "user",
      enabled: true,
    })),
  ];
  const jobDescription =
    values.job === undefined ? undefined : await readFile(values.job, "utf8");

  const runId = new Date().toISOString().replaceAll(/[:.]/g, "-");
  const outDir = join(import.meta.dirname, "..", "eval-output", runId);
  await mkdir(outDir, { recursive: true });
  for (const persona of personas) {
    const { profile, drafts } = fixtureWorkspace(persona);
    const [handwritten] = drafts;
    if (handwritten !== undefined) {
      await writeFile(
        join(outDir, `${persona}.handwritten.md`),
        `${cvToMarkdown(mergeCv(handwritten, profile))}\n`,
      );
    }
  }

  // quotas are per model, so models don't slow each other down
  const runs = await Promise.all(
    candidates.map(async (candidate) => {
      const { provider, model } = candidate;
      const apiKey = keyFor(provider);
      if (apiKey === undefined) {
        console.log(
          `${provider} ${model}: skipped, no ${KEY_VARIABLES[provider]} in .env`,
        );
        return [];
      }
      const settings = { ...modelSettings(provider, model), ...overrides };
      const runPersona = async (persona: FixturePersona) => {
        const run = await evaluate(
          persona,
          candidate,
          apiKey,
          settings,
          jobDescription,
          guidelines,
        );
        const name = `${persona}.${provider}.${model.replaceAll(/[^\w.-]+/g, "-")}`;
        await writeFile(
          join(outDir, `${name}.json`),
          `${JSON.stringify(run, null, 2)}\n`,
        );
        await writeFile(
          join(outDir, `${name}.md`),
          `${renderRun(run, guidelines)}\n`,
        );
        for (const row of summaryRows(run)) console.log(row);
        return run;
      };
      if (provider !== "groq") return Promise.all(personas.map(runPersona));
      // Groq's free tokens per minute fit one persona at a time
      const done: Run[] = [];
      for (const persona of personas) done.push(await runPersona(persona));
      return done;
    }),
  );

  const summary = [
    `# Evaluation ${runId}`,
    "",
    `Prompts ${[PROPOSE_APPROACH_PROMPT_VERSION, GENERATE_PROMPT_VERSION, REVISE_SECTION_PROMPT_VERSION].join(", ")}${values.job === undefined ? "" : `, with the job ad ${values.job}`}`,
    "",
    "Persona | Model | Step | Result | What | Attempts | Seconds | Tokens in | Tokens out",
    "--- | --- | --- | --- | --- | --- | --- | --- | ---",
    ...runs.flat().flatMap(summaryRows),
  ].join("\n");
  await writeFile(join(outDir, "summary.md"), `${summary}\n`);
  console.log(`\nSaved to ${outDir}`);
}

await main();
