import { useEffect, useRef, useState } from "react";
import {
  createLlmClient,
  type AiSettings,
  type LlmClient,
} from "../core/index.ts";

// which request of how many, for a task that takes several
export interface AiTaskStep {
  number: number;
  of: number;
}

export type AiTaskStatus =
  | { state: "idle" }
  // waiting: the model's quota for the minute is used up, and it carries on by itself
  | {
      state: "running";
      settings: AiSettings;
      waiting: boolean;
      step?: AiTaskStep;
    }
  | {
      state: "failed";
      settings: AiSettings;
      error: unknown;
      step?: AiTaskStep | undefined;
    };

export type AiWork<Result> = (
  client: LlmClient,
  signal: AbortSignal,
  onStep: (step: AiTaskStep) => void,
) => Promise<Result>;

// Groq's free plan fits about two requests a minute, so an approach and then a draft can
// need a pause; anything longer is for the person to decide on
const MAX_WAIT_SECONDS = 75;

// Runs one AI task at a time with the person's key. Cancelling, starting another and
// leaving the page all drop the reply, so onDone only sees one that's still wanted.
export function useAiTask<Result>(onDone: (result: Result) => void) {
  const [status, setStatus] = useState<AiTaskStatus>({ state: "idle" });
  const running = useRef<AbortController>(null);

  useEffect(
    () => () => {
      running.current?.abort();
    },
    [],
  );

  function cancel() {
    running.current?.abort();
    running.current = null;
    setStatus({ state: "idle" });
  }

  async function run(settings: AiSettings, work: AiWork<Result>) {
    running.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;
    let step: AiTaskStep | undefined;
    const showRunning = (waiting: boolean) => {
      if (signal.aborted) return;
      setStatus({
        state: "running",
        settings,
        waiting,
        ...(step === undefined ? {} : { step }),
      });
    };
    showRunning(false);
    const client = createLlmClient({
      ...settings,
      maxWaitSeconds: MAX_WAIT_SECONDS,
      onWait: () => {
        showRunning(true);
      },
    });
    try {
      const result = await work(client, signal, (next) => {
        step = next;
        showRunning(false);
      });
      if (signal.aborted) return;
      setStatus({ state: "idle" });
      onDone(result);
    } catch (error) {
      if (!signal.aborted) {
        setStatus({ state: "failed", settings, error, step });
      }
    }
  }

  return { status, run, cancel };
}
