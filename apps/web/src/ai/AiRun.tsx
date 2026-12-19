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
  disabled: boolean;
  onTryAgain: () => void;
  onOtherModel: (model: string) => void;
}

function Failed({
  settings,
  error,
  disabled,
  onTryAgain,
  onOtherModel,
}: FailedProps) {
  const next = nextSteps(error);
  const other = otherModel(settings);
  return (
    <div className="space-y-3">
      <Notice tone="warning">{errorMessage(error, settings)}</Notice>
      <div className="flex flex-wrap gap-2">
        {next.tryAgain && (
          <Button variant="primary" disabled={disabled} onClick={onTryAgain}>
            Try again
          </Button>
        )}
        {next.otherModel && (
          <Button
            disabled={disabled}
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

interface Confirm {
  // what the second click says
  label: string;
  note?: string;
  // what another way of going through with it says
  alternativeLabel?: string;
}

interface AiRunProps<Result> {
  label: string;
  // while what it needs isn't filled in
  disabled?: boolean;
  // set when running it replaces something
  confirm?: Confirm | undefined;
  // what stands in the way of running it
  problems?: readonly InputProblem[];
  // what may go wrong with these settings, though it's worth a try
  warning?: (settings: AiSettings) => string | undefined;
  work: AiWork<Result>;
  onDone: (result: Result, choseAlternative: boolean) => void;
}

// a button for an AI task, with everything around it: the key it needs, the wait and
// what went wrong
export function AiRun<Result>({
  label,
  disabled = false,
  confirm,
  problems = [],
  warning,
  work,
  onDone,
}: AiRunProps<Result>) {
  const store = useAiSettingsStore();
  const settings = useAiSettings();
  // kept for "Try again"
  const [alternative, setAlternative] = useState(false);
  const { status, run, cancel } = useAiTask(
    (done: { result: Result; alternative: boolean }) => {
      onDone(done.result, done.alternative);
    },
  );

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
  const start = (asAlternative: boolean, chosen: AiSettings = settings) => {
    setAlternative(asAlternative);
    void run(chosen, async (client, signal) => ({
      result: await work(client, signal),
      alternative: asAlternative,
    }));
  };
  if (status.state === "failed") {
    return (
      <Failed
        settings={status.settings}
        error={status.error}
        disabled={disabled}
        onTryAgain={() => {
          start(alternative);
        }}
        onOtherModel={(model) => {
          start(alternative, store.save({ ...settings, model }));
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
      {confirm === undefined ? (
        <Button
          variant="primary"
          disabled={disabled}
          onClick={() => {
            start(false);
          }}
        >
          {label}
        </Button>
      ) : (
        <ConfirmButton
          confirmLabel={confirm.label}
          disabled={disabled}
          note={confirm.note}
          onConfirm={() => {
            start(false);
          }}
          alternative={
            confirm.alternativeLabel === undefined
              ? undefined
              : {
                  label: confirm.alternativeLabel,
                  onConfirm: () => {
                    start(true);
                  },
                }
          }
        >
          {label}
        </ConfirmButton>
      )}
    </div>
  );
}
