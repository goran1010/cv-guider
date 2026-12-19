import {
  createLlmClient,
  type AiSettings,
  type LlmClient,
} from "@cv-guider/core";
import { useEffect, useRef, useState } from "react";

export type AiTaskStatus =
  | { state: "idle" }
  | { state: "running"; settings: AiSettings }
  | { state: "failed"; settings: AiSettings; error: unknown };

export type AiWork<Result> = (
  client: LlmClient,
  signal: AbortSignal,
) => Promise<Result>;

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
    setStatus({ state: "running", settings });
    try {
      const result = await work(createLlmClient(settings), signal);
      if (signal.aborted) return;
      setStatus({ state: "idle" });
      onDone(result);
    } catch (error) {
      if (!signal.aborted) setStatus({ state: "failed", settings, error });
    }
  }

  return { status, run, cancel };
}
