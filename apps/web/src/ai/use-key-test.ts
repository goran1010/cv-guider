import {
  LlmError,
  checkKey,
  createLlmClient,
  type AiSettings,
} from "@cv-guider/core";
import { useRef, useState } from "react";

export type KeyTest =
  | { state: "idle" }
  | { state: "running" }
  | { state: "works" }
  | { state: "failed"; message: string };

function messageFor(error: unknown, { provider }: AiSettings): string {
  if (!(error instanceof LlmError)) {
    return "Something went wrong in the app. Reload the page and try again.";
  }
  return error.kind === "auth" && provider === "gemini"
    ? `${error.message} If you've just made it, wait a minute and test again.`
    : error.message;
}

export function useKeyTest() {
  const [test, setTest] = useState<KeyTest>({ state: "idle" });
  const running = useRef<AbortController>(null);

  function reset() {
    running.current?.abort();
    running.current = null;
    setTest({ state: "idle" });
  }

  async function run(settings: AiSettings) {
    reset();
    const controller = new AbortController();
    running.current = controller;
    setTest({ state: "running" });
    let result: KeyTest;
    try {
      await checkKey(createLlmClient(settings), { signal: controller.signal });
      result = { state: "works" };
    } catch (error) {
      result = { state: "failed", message: messageFor(error, settings) };
    }
    if (!controller.signal.aborted) setTest(result);
  }

  return { test, run, reset };
}
