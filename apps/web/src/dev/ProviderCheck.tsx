import {
  AI_PROVIDERS,
  analyzeResourceWireSchema,
  createLlmClient,
  LlmError,
  PROVIDERS,
  type AiProvider,
  type AnalyzeResourceWire,
  type JsonCompletion,
} from "@cv-guider/core";
import { useState } from "react";

const DEFAULT_MODELS: Record<AiProvider, string> = {
  groq: "openai/gpt-oss-20b",
  gemini: "gemini-3.5-flash-lite",
};

const SYSTEM =
  "You extract CV-writing advice from a source. Keep only advice about the CV itself; set anything else aside with a reason.";
const USER = [
  "Source: a careers office handout.",
  "Keep your CV to one page. Write a fresh cover letter for every application. Start each bullet with the result, not the task.",
].join("\n\n");

type Outcome =
  | { state: "idle" }
  | { state: "running" }
  | {
      state: "ok";
      completion: JsonCompletion<AnalyzeResourceWire>;
      seconds: number;
    }
  | {
      state: "failed";
      kind: string;
      message: string;
      detail: string | undefined;
    };

export function ProviderCheck() {
  const [provider, setProvider] = useState<AiProvider>("gemini");
  const [model, setModel] = useState(DEFAULT_MODELS.gemini);
  // memory only: never stored, sent only to the chosen provider
  const [apiKey, setApiKey] = useState("");
  const [outcome, setOutcome] = useState<Outcome>({ state: "idle" });

  function chooseProvider(value: string) {
    const chosen = AI_PROVIDERS.find((name) => name === value);
    if (chosen) {
      setProvider(chosen);
      setModel(DEFAULT_MODELS[chosen]);
    }
  }

  async function run() {
    setOutcome({ state: "running" });
    const started = performance.now();
    try {
      const completion = await createLlmClient({
        provider,
        apiKey: apiKey.trim(),
        model: model.trim(),
      }).completeJson({
        task: "analyzeResource",
        system: SYSTEM,
        user: USER,
        schema: analyzeResourceWireSchema,
      });
      setOutcome({
        state: "ok",
        completion,
        seconds: (performance.now() - started) / 1000,
      });
    } catch (error) {
      setOutcome(
        error instanceof LlmError
          ? {
              state: "failed",
              kind: error.kind,
              message: error.message,
              detail: error.detail,
            }
          : {
              state: "failed",
              kind: "unexpected",
              message: String(error),
              detail: undefined,
            },
      );
    }
  }

  return (
    <main>
      <h1>Provider check (dev only)</h1>
      <p>
        Calls the provider straight from this browser, from{" "}
        <code>{window.location.origin}</code>, the way the app will with a
        user&apos;s own key. The key stays in this page&apos;s memory: it
        isn&apos;t stored, and it goes only to the provider you pick.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <p>
          <label>
            Provider{" "}
            <select
              value={provider}
              onChange={(event) => {
                chooseProvider(event.target.value);
              }}
            >
              {AI_PROVIDERS.map((name) => (
                <option key={name} value={name}>
                  {PROVIDERS[name].name}
                </option>
              ))}
            </select>
          </label>
        </p>
        <p>
          <label>
            Model{" "}
            <input
              value={model}
              spellCheck={false}
              onChange={(event) => {
                setModel(event.target.value);
              }}
            />
          </label>
        </p>
        <p>
          <label>
            API key{" "}
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
              }}
            />
          </label>
        </p>
        <button
          type="submit"
          disabled={outcome.state === "running" || apiKey.trim() === ""}
        >
          {outcome.state === "running" ? "Calling…" : "Test"}
        </button>
      </form>

      {outcome.state === "ok" && (
        <section>
          <h2>Works</h2>
          <p>
            {outcome.completion.data.guidelines.length} guidelines,{" "}
            {outcome.completion.data.ignored.length} ignored; attempts{" "}
            {outcome.completion.attempts}; tokens{" "}
            {outcome.completion.usage.inputTokens} in,{" "}
            {outcome.completion.usage.outputTokens} out;{" "}
            {outcome.seconds.toFixed(1)} s
          </p>
          <pre>{JSON.stringify(outcome.completion.data, null, 2)}</pre>
        </section>
      )}
      {outcome.state === "failed" && (
        <section>
          <h2>Failed: {outcome.kind}</h2>
          <p>{outcome.message}</p>
          {outcome.detail !== undefined && <pre>{outcome.detail}</pre>}
          {outcome.kind === "network" && (
            <p>
              Browsers hide the reason for a CORS refusal from the page. Open
              the developer console to see whether CORS blocked the call.
            </p>
          )}
        </section>
      )}
    </main>
  );
}
