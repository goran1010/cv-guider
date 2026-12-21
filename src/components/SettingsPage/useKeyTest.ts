import { useRef, useState } from "react";
import {
  checkKey,
  createLlmClient,
  type AiSettings,
} from "../../core/index.ts";
import { errorMessage } from "../ai/utils/messages.ts";

export type KeyTest =
  | { state: "idle" }
  | { state: "running" }
  | { state: "works" }
  | { state: "failed"; message: string };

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
      result = { state: "failed", message: errorMessage(error, settings) };
    }
    if (!controller.signal.aborted) setTest(result);
  }

  return { test, run, reset };
}
