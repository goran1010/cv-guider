import { PROVIDERS, type AiSettings } from "@cv-guider/core";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Button, ButtonLink } from "../ui/Button.tsx";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { Notice } from "../ui/Notice.tsx";
import { useAiSettings, useAiSettingsStore } from "./hooks.ts";
import { errorMessage, nextSteps, otherModel } from "./messages.ts";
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

interface FailedProps {
  settings: AiSettings;
  error: unknown;
  onTryAgain: () => void;
  onOtherModel: (model: string) => void;
}

function Failed({ settings, error, onTryAgain, onOtherModel }: FailedProps) {
  const next = nextSteps(error);
  const other = otherModel(settings);
  return (
    <div className="space-y-3">
      <Notice tone="warning">{errorMessage(error, settings)}</Notice>
      <div className="flex flex-wrap gap-2">
        {next.tryAgain && (
          <Button variant="primary" onClick={onTryAgain}>
            Try again
          </Button>
        )}
        {next.otherModel && (
          <Button
            onClick={() => {
              onOtherModel(other);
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

export interface InputProblem {
  text: string;
  // where to fix it, when that's another page
  to?: string;
}

function Problems({ problems }: { problems: readonly InputProblem[] }) {
  return (
    <Notice tone="warning">
      <p>Before the AI can help with this CV:</p>
      <ul className="mt-1 list-disc pl-5">
        {problems.map(({ text, to }) => (
          <li key={text}>
            {to === undefined ? (
              text
            ) : (
              <Link className="underline" to={to}>
                {text}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Notice>
  );
}

interface AiRunProps<Result> {
  label: string;
  // set when running it replaces something: what the second click says
  confirmLabel?: string | undefined;
  // what stands in the way of running it
  problems?: readonly InputProblem[];
  // what may go wrong with these settings, though it's worth a try
  warning?: (settings: AiSettings) => string | undefined;
  work: AiWork<Result>;
  onDone: (result: Result) => void;
}

// a button for an AI task, with everything around it: the key it needs, the wait and
// what went wrong
export function AiRun<Result>({
  label,
  confirmLabel,
  problems = [],
  warning,
  work,
  onDone,
}: AiRunProps<Result>) {
  const store = useAiSettingsStore();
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
  if (problems.length > 0) return <Problems problems={problems} />;
  if (status.state === "running") {
    return (
      <Running
        settings={status.settings}
        waiting={status.waiting}
        onCancel={cancel}
      />
    );
  }
  const start = (chosen: AiSettings = settings) => {
    void run(chosen, work);
  };
  if (status.state === "failed") {
    return (
      <Failed
        settings={status.settings}
        error={status.error}
        onTryAgain={() => {
          start();
        }}
        onOtherModel={(model) => {
          start(store.save({ ...settings, model }));
        }}
      />
    );
  }
  const warningText = warning?.(settings);
  return (
    <div className="space-y-3">
      {warningText !== undefined && (
        <Notice tone="warning">{warningText}</Notice>
      )}
      {confirmLabel === undefined ? (
        <Button
          variant="primary"
          onClick={() => {
            start();
          }}
        >
          {label}
        </Button>
      ) : (
        <ConfirmButton
          confirmLabel={confirmLabel}
          onConfirm={() => {
            start();
          }}
        >
          {label}
        </ConfirmButton>
      )}
    </div>
  );
}
