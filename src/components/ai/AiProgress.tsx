import { useEffect, useState } from "react";
import { PROVIDERS, type AiSettings } from "../../core/index.ts";
import { Button, ButtonLink } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { useFromHere } from "../../customHooks/useWayBack.ts";
import {
  useAiSettings,
  useAiSettingsStore,
} from "../../customHooks/useAiSettings.ts";
import { errorMessage, nextSteps, otherModel } from "./utils/messages.ts";
import type { AiTaskStatus, AiTaskStep } from "../../customHooks/useAiTask.ts";

function SecondsPassed() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      setSeconds(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return (
    <span className="text-sm text-stone-500 tabular-nums">{seconds} s</span>
  );
}

function runningText(
  { provider, model }: AiSettings,
  waiting: boolean,
  step: AiTaskStep | undefined,
): string {
  const { name, freeTokensPerMinute } = PROVIDERS[provider];
  if (step !== undefined && step.of > 1) {
    return [
      `Reading part ${String(step.number)} of ${String(step.of)} with ${name} (${model}).`,
      freeTokensPerMinute === undefined
        ? "Each part takes a few seconds, or longer when the model is busy."
        : `${name}'s free plan takes about one part a minute, and it goes on by itself.`,
      "Stay on this page until it's done.",
    ].join(" ");
  }
  return waiting
    ? `${name}'s free plan takes only so much a minute, and that's used up. This carries on by itself within a minute or so.`
    : `Waiting for ${name} (${model}). It usually takes a few seconds, but can take a minute or two when the model is busy.`;
}

interface RunningProps {
  settings: AiSettings;
  waiting: boolean;
  step: AiTaskStep | undefined;
  onCancel: () => void;
}

function Running({ settings, waiting, step, onCancel }: RunningProps) {
  return (
    <div className="space-y-2">
      <Notice>{runningText(settings, waiting, step)}</Notice>
      <div className="flex items-center gap-3">
        <Button onClick={onCancel}>Cancel</Button>
        <SecondsPassed />
      </div>
    </div>
  );
}

interface AiProgressProps {
  status: Exclude<AiTaskStatus, { state: "idle" }>;
  disabled?: boolean;
  howToShorten: string;
  onCancel: () => void;
  onRetry: (settings: AiSettings) => void;
}

// the wait for an AI task, or what went wrong with it and what to do next
export function AiProgress({
  status,
  disabled = false,
  howToShorten,
  onCancel,
  onRetry,
}: AiProgressProps) {
  const store = useAiSettingsStore();
  const fromHere = useFromHere();
  // the key may have been changed or removed since the task started
  const settings = useAiSettings();

  if (status.state === "running") {
    return (
      <Running
        settings={status.settings}
        waiting={status.waiting}
        step={status.step}
        onCancel={onCancel}
      />
    );
  }
  const next = nextSteps(status.error, status.settings);
  const other = otherModel(settings ?? status.settings);
  const { step } = status;
  return (
    <div className="space-y-3">
      <Notice tone="warning">
        {errorMessage(status.error, status.settings, howToShorten)}
        {step !== undefined &&
          step.number > 1 &&
          ` It stopped at part ${String(step.number)} of ${String(step.of)}, and goes on from there when you try again.`}
      </Notice>
      <div className="flex flex-wrap gap-2">
        {next.tryAgain && settings && (
          <Button
            variant="ai"
            disabled={disabled}
            onClick={() => {
              onRetry(settings);
            }}
          >
            Try again
          </Button>
        )}
        {next.otherModel && settings && (
          <Button
            disabled={disabled}
            onClick={() => {
              onRetry(store.save({ ...settings, model: other }));
            }}
          >
            Switch to {other}
          </Button>
        )}
        {next.settings && (
          <ButtonLink to="/settings#ai" state={fromHere} variant="primary">
            Check your AI settings
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
