import { PROVIDERS, type AiSettings } from "@cv-guider/core";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "../ui/Button.tsx";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { Notice } from "../ui/Notice.tsx";
import { useAiSettings } from "./hooks.ts";
import { errorMessage } from "./messages.ts";
import { useAiTask, type AiWork } from "./use-ai-task.ts";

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
  onCancel: () => void;
}

function Running({ settings: { provider, model }, onCancel }: RunningProps) {
  return (
    <div className="space-y-2">
      <Notice>
        Waiting for {PROVIDERS[provider].name} ({model}). It usually takes a few
        seconds, but can take a minute or two when the model is busy.
      </Notice>
      <div className="flex items-center gap-3">
        <Button onClick={onCancel}>Cancel</Button>
        <SecondsPassed />
      </div>
    </div>
  );
}

interface AiRunProps<Result> {
  label: string;
  // set when running it replaces something: what the second click says
  confirmLabel?: string | undefined;
  work: AiWork<Result>;
  onDone: (result: Result) => void;
}

// a button for an AI task, with everything around it: the key it needs, the wait and
// what went wrong
export function AiRun<Result>({
  label,
  confirmLabel,
  work,
  onDone,
}: AiRunProps<Result>) {
  const settings = useAiSettings();
  const { status, run, cancel } = useAiTask(onDone);

  if (settings === null) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-stone-600">
          This needs a free AI key of your own. It takes a couple of minutes to
          get one.
        </p>
        <ButtonLink to="/ai">Set up AI</ButtonLink>
      </div>
    );
  }
  if (status.state === "running") {
    return <Running settings={status.settings} onCancel={cancel} />;
  }
  const start = () => {
    void run(settings, work);
  };
  return (
    <div className="space-y-3">
      {status.state === "failed" && (
        <Notice tone="warning">
          {errorMessage(status.error, status.settings)}
        </Notice>
      )}
      {confirmLabel === undefined ? (
        <Button variant="primary" onClick={start}>
          {label}
        </Button>
      ) : (
        <ConfirmButton confirmLabel={confirmLabel} onConfirm={start}>
          {label}
        </ConfirmButton>
      )}
    </div>
  );
}
