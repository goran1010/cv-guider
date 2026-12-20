// Checks which models and structured-output modes work with the keys in .env.
//   npm run ping -- --list                      models each key can use
//   npm run ping -- gemini:<model> groq:<model> try each model in both modes
// Options: --mode json_schema|json_object (one mode only), --pause <seconds>.
// Prints results only, never a key.

import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import {
  AI_PROVIDERS,
  analyzeResourceWireSchema,
  createLlmClient,
  LlmError,
  PROVIDERS,
  type AiProvider,
  type OutputMode,
} from "../src/core/index.ts";
import {
  KEY_VARIABLES,
  keyFor,
  MODES,
  parseCandidates,
  parseMode,
  redact,
} from "./providers.ts";

const SYSTEM =
  "You extract CV-writing advice from a source. Keep only advice about the CV itself; set anything else aside with a reason.";
const USER = [
  "Source: a careers office handout.",
  "Keep your CV to one page. Write a fresh cover letter for every application. Start each bullet with the result, not the task.",
].join("\n\n");

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    list: { type: "boolean", default: false },
    mode: { type: "string" },
    pause: { type: "string", default: "13" },
  },
});

async function listModels(provider: AiProvider, apiKey: string) {
  const response = await fetch(`${PROVIDERS[provider].baseUrl}models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  const text = await response.text();
  if (!response.ok) {
    console.log(
      `  ${String(response.status)}: ${redact(text, apiKey).slice(0, 300)}`,
    );
    return;
  }
  const { data } = JSON.parse(text) as { data?: { id: string }[] };
  for (const id of (data ?? []).map((model) => model.id).sort()) {
    console.log(`  ${id}`);
  }
}

async function ping(
  provider: AiProvider,
  model: string,
  mode: OutputMode,
  apiKey: string,
) {
  const label = `${provider} ${model} ${mode}`.padEnd(52);
  const started = performance.now();
  try {
    const { data, usage, attempts } = await createLlmClient({
      provider,
      apiKey,
      model,
      settings: { mode },
    }).completeJson({
      task: "analyzeResource",
      system: SYSTEM,
      user: USER,
      schema: analyzeResourceWireSchema,
    });
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    console.log(
      `${label} ok: ${String(data.guidelines.length)} guidelines, ${String(data.ignored.length)} ignored; attempts ${String(attempts)}; tokens ${String(usage.inputTokens)} in, ${String(usage.outputTokens)} out; ${seconds} s`,
    );
  } catch (error) {
    if (!(error instanceof LlmError)) throw error;
    console.log(`${label} ${error.kind}: ${error.message}`);
    if (error.detail !== undefined) {
      console.log(`    ${error.detail.replaceAll("\n", "\n    ")}`);
    }
  }
}

async function main() {
  if (values.list) {
    for (const provider of AI_PROVIDERS) {
      const apiKey = keyFor(provider);
      console.log(`${PROVIDERS[provider].name}:`);
      if (apiKey === undefined) {
        console.log(`  skipped, no ${KEY_VARIABLES[provider]} in .env`);
      } else {
        await listModels(provider, apiKey);
      }
    }
    return;
  }

  const mode = parseMode(values.mode);
  const modes = mode === undefined ? MODES : [mode];
  const pauseMs = Number(values.pause) * 1000;
  const candidates = parseCandidates(positionals);
  if (candidates.length === 0) {
    console.log("Usage: npm run ping -- --list | <provider:model>...");
    return;
  }

  let first = true;
  for (const { provider, model } of candidates) {
    const apiKey = keyFor(provider);
    if (apiKey === undefined) {
      console.log(
        `${provider} ${model}: skipped, no ${KEY_VARIABLES[provider]} in .env`,
      );
      continue;
    }
    for (const mode of modes) {
      // free tiers allow only a few requests a minute
      if (!first) await sleep(pauseMs);
      first = false;
      await ping(provider, model, mode, apiKey);
    }
  }
}

await main();
