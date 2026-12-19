import { PROVIDERS, type AiSettings } from "@cv-guider/core";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "../ui/Button.tsx";
import { Notice } from "../ui/Notice.tsx";
import { useAiSettings, useAiSettingsStore } from "./hooks.ts";
import { errorMessage, nextSteps, otherModel } from "./messages.ts";
import type { AiTaskStatus } from "./use-ai-task.ts";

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

interface RunningProps {
  settings: AiSettings;
  waiting: boolean;
  onCancel: () => void;
}

function Running({
  settings: { provider, model },
  waiting,
  onCancel,
}: RunningProps) {
  const { name } = PROVIDERS[provider];
  return (
    <div className="space-y-2">
      <Notice>
        {waiting
          ? `${name}'s free plan takes only so much a minute, and that's used up. This carries on by itself within a minute or so.`
          : `Waiting for ${name} (${model}). It usually takes a few seconds, but can take a minute or two when the model is busy.`}
      </Notice>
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
  // the key may have been changed or removed since the task started
  const settings = useAiSettings();

  if (status.state === "running") {
    return (
      <Running
        settings={status.settings}
        waiting={status.waiting}
        onCancel={onCancel}
      />
    );
  }
  const next = nextSteps(status.error, status.settings);
  const other = otherModel(settings ?? status.settings);
  return (
    <div className="space-y-3">
      <Notice tone="warning">
        {errorMessage(status.error, status.settings, howToShorten)}
      </Notice>
      <div className="flex flex-wrap gap-2">
        {next.tryAgain && settings && (
          <Button
            variant="primary"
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
          <ButtonLink to="/ai" variant="primary">
            Check your AI settings
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
