// Generates a CV draft for each fixture persona on each candidate model, fact-checks
// it and saves it for review.
//   npm run spike -- gemini:<model> groq:<model>
// Options: --persona <name> (repeatable; all by default), --mode json_schema|json_object,
// --temperature <n>, --reasoning-effort low|medium|high, --max-tokens <n> (the preset's
// settings by default), --pause <seconds> between requests.
// Writes spike-output/<run>/: a .json per draft with the raw replies, a .md to read,
// the hand-written fixture drafts for comparison, and summary.md.
// Prints results only, never a key.

import { mkdir, writeFile } from "node:fs/promises";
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
  type CvDraft,
  type FactWarning,
  type ModelSettings,
  type Profile,
  REASONING_EFFORTS,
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

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    persona: { type: "string", multiple: true },
    mode: { type: "string" },
    temperature: { type: "string" },
    "reasoning-effort": { type: "string" },
    "max-tokens": { type: "string" },
    pause: { type: "string", default: "15" },
  },
});

interface Reply {
  status: number;
  limits: Record<string, string>;
  content: unknown;
}

interface Run {
  persona: FixturePersona;
  provider: Candidate["provider"];
  model: string;
  settings: ModelSettings;
  temperature: number | null;
  promptVersion: string;
  seconds: number;
  outcome: string;
  error: { message: string; detail: string | null } | null;
  attempts: number | null;
  usage: TokenUsage | null;
  warnings: FactWarning[];
  draft: CvDraft | null;
  replies: Reply[];
}

function isPersona(value: string): value is FixturePersona {
  return (FIXTURE_PERSONAS as readonly string[]).includes(value);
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

function renderDraft(draft: CvDraft, profile: Profile): string {
  return cvToMarkdown(mergeCv(draft, profile));
}

function bulletCount(draft: CvDraft): number {
  return draft.sections.reduce(
    (count, section) =>
      section.kind === "skills" || section.kind === "languages"
        ? count
        : count +
          section.items.reduce((sum, { bullets }) => sum + bullets.length, 0),
    0,
  );
}

function renderRun(run: Run, profile: Profile): string {
  const about = [
    "---",
    "",
    `Model: ${run.provider} \`${run.model}\` (${settingsLabel(run.settings)}${run.temperature === null ? "" : `, temperature ${String(run.temperature)}`}), prompt ${run.promptVersion}`,
    `Result: ${run.outcome}, attempts ${String(run.attempts ?? "-")}, ${run.seconds.toFixed(1)} s, tokens ${String(run.usage?.inputTokens ?? "-")} in, ${String(run.usage?.outputTokens ?? "-")} out`,
  ];
  if (run.draft === null) {
    return [
      ...about,
      `Error: ${run.error?.message ?? ""}`,
      "",
      "```text",
      run.error?.detail ?? "",
      "```",
    ].join("\n");
  }
  const warnings =
    run.warnings.length === 0
      ? ["Fact check: no warnings"]
      : [
          "Fact check:",
          "",
          ...run.warnings.map(
            ({ path, message }) => `- \`${path.join(".")}\`: ${message}`,
          ),
        ];
  return [
    renderDraft(run.draft, profile),
    "",
    ...about,
    `Bullets: ${String(bulletCount(run.draft))}`,
    ...warnings,
  ].join("\n");
}

function settingsLabel({
  mode,
  reasoningEffort,
  maxOutputTokens,
}: ModelSettings): string {
  return [
    mode,
    reasoningEffort === undefined ? "" : `effort ${reasoningEffort}`,
    maxOutputTokens === undefined ? "" : `max ${String(maxOutputTokens)}`,
  ]
    .filter(Boolean)
    .join(", ");
}

function fileName(run: Pick<Run, "persona" | "provider" | "model">): string {
  return `${run.persona}.${run.provider}.${run.model.replaceAll(/[^\w.-]+/g, "-")}`;
}

async function runOne(
  persona: FixturePersona,
  { provider, model }: Candidate,
  apiKey: string,
  settings: ModelSettings,
  temperature: number | undefined,
): Promise<Run> {
  const { profile, guidelines, drafts } = fixtureWorkspace(persona);
  const [draft] = drafts;
  if (draft === undefined) throw new Error(`No fixture draft for ${persona}`);

  const replies: Reply[] = [];
  const recordingFetch: typeof fetch = async (input, init) => {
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
  const client = createLlmClient({
    provider,
    apiKey,
    model,
    settings,
    fetch: recordingFetch,
  });

  const base = {
    persona,
    provider,
    model,
    settings,
    temperature: temperature ?? null,
    promptVersion: GENERATE_PROMPT_VERSION,
    replies,
  };
  const started = performance.now();
  const seconds = () => (performance.now() - started) / 1000;
  try {
    const result = await generate(
      client,
      { profile, guidelines, draft },
      temperature === undefined ? {} : { temperature },
    );
    return {
      ...base,
      seconds: seconds(),
      outcome: "ok",
      error: null,
      attempts: result.attempts,
      usage: result.usage,
      warnings: result.warnings,
      draft: result.draft,
    };
  } catch (error) {
    if (!(error instanceof LlmError)) throw error;
    return {
      ...base,
      seconds: seconds(),
      outcome: error.kind,
      error: { message: error.message, detail: error.detail ?? null },
      attempts: null,
      usage: null,
      warnings: [],
      draft: null,
    };
  }
}

function summaryRow(run: Run): string {
  return [
    run.persona,
    `${run.provider} \`${run.model}\``,
    settingsLabel(run.settings),
    run.outcome,
    String(run.attempts ?? "-"),
    run.draft === null ? "-" : String(run.warnings.length),
    run.draft === null ? "-" : String(bulletCount(run.draft)),
    run.seconds.toFixed(1),
    String(run.usage?.inputTokens ?? "-"),
    String(run.usage?.outputTokens ?? "-"),
  ].join(" | ");
}

async function main() {
  const candidates = parseCandidates(positionals);
  if (candidates.length === 0) {
    console.log(
      "Usage: npm run spike -- <provider:model>... [--persona <name>]",
    );
    return;
  }
  const mode = parseMode(values.mode);
  const reasoningEffort = REASONING_EFFORTS.find(
    (effort) => effort === values["reasoning-effort"],
  );
  if (values["reasoning-effort"] !== undefined && !reasoningEffort) {
    throw new Error(
      `--reasoning-effort must be one of ${REASONING_EFFORTS.join(", ")}`,
    );
  }
  const maxOutputTokens = Number(values["max-tokens"]);
  const overrides: Partial<ModelSettings> = {
    ...(mode === undefined ? {} : { mode }),
    ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
    ...(values["max-tokens"] === undefined ? {} : { maxOutputTokens }),
  };
  const temperature =
    values.temperature === undefined ? undefined : Number(values.temperature);
  if (temperature !== undefined && !Number.isFinite(temperature)) {
    throw new Error("--temperature must be a number");
  }
  const personas = (values.persona ?? [...FIXTURE_PERSONAS]).map((persona) => {
    if (!isPersona(persona)) {
      throw new Error(
        `--persona must be one of ${FIXTURE_PERSONAS.join(", ")}`,
      );
    }
    return persona;
  });
  const pauseMs = Number(values.pause) * 1000;

  const runId = new Date().toISOString().replaceAll(/[:.]/g, "-");
  const outDir = join(import.meta.dirname, "..", "spike-output", runId);
  await mkdir(outDir, { recursive: true });
  for (const persona of personas) {
    const { profile, drafts } = fixtureWorkspace(persona);
    const [handwritten] = drafts;
    if (handwritten !== undefined) {
      await writeFile(
        join(outDir, `${persona}.handwritten.md`),
        `${renderDraft(handwritten, profile)}\n`,
      );
    }
  }

  const runs: Run[] = [];
  let first = true;
  for (const candidate of candidates) {
    const apiKey = keyFor(candidate.provider);
    if (apiKey === undefined) {
      console.log(
        `${candidate.provider} ${candidate.model}: skipped, no ${KEY_VARIABLES[candidate.provider]} in .env`,
      );
      continue;
    }
    const settings = {
      ...modelSettings(candidate.provider, candidate.model),
      ...overrides,
    };
    for (const persona of personas) {
      // free tiers allow only a few requests and tokens a minute
      if (!first) await sleep(pauseMs);
      first = false;
      const run = await runOne(
        persona,
        candidate,
        apiKey,
        settings,
        temperature,
      );
      runs.push(run);
      const name = fileName(run);
      await writeFile(
        join(outDir, `${name}.json`),
        `${JSON.stringify(run, null, 2)}\n`,
      );
      await writeFile(
        join(outDir, `${name}.md`),
        `${renderRun(run, fixtureWorkspace(persona).profile)}\n`,
      );
      console.log(summaryRow(run));
    }
  }

  const summary = [
    `# Spike ${runId}`,
    "",
    `Prompt ${GENERATE_PROMPT_VERSION}`,
    "",
    "Persona | Model | Mode | Result | Attempts | Warnings | Bullets | Seconds | Tokens in | Tokens out",
    "--- | --- | --- | --- | --- | --- | --- | --- | --- | ---",
    ...runs.map(summaryRow),
  ].join("\n");
  await writeFile(join(outDir, "summary.md"), `${summary}\n`);
  console.log(`\nSaved to ${outDir}`);
}

await main();
