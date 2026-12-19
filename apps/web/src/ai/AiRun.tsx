import type { AiSettings } from "@cv-guider/core";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "../ui/Button.tsx";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { Notice } from "../ui/Notice.tsx";
import { AiProgress } from "./AiProgress.tsx";
import { useAiSettings } from "./hooks.ts";
import { NeedsKey } from "./NeedsKey.tsx";
import { useAiTask, type AiWork } from "./use-ai-task.ts";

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
  question: string;
  note?: string;
  // what going through with it says
  label: string;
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
  const settings = useAiSettings();
  // kept for "Try again"
  const [alternative, setAlternative] = useState(false);
  const { status, run, cancel } = useAiTask(
    (done: { result: Result; alternative: boolean }) => {
      onDone(done.result, done.alternative);
    },
  );

  if (settings === null) return <NeedsKey />;
  if (problems.length > 0) return <Problems problems={problems} />;
  const start = (asAlternative: boolean, chosen: AiSettings = settings) => {
    setAlternative(asAlternative);
    void run(chosen, async (client, signal, onStep) => ({
      result: await work(client, signal, onStep),
      alternative: asAlternative,
    }));
  };
  if (status.state !== "idle") {
    return (
      <AiProgress
        status={status}
        disabled={disabled}
        howToShorten="Shorten the job description or turn off some guidelines, and try again."
        onCancel={cancel}
        onRetry={(chosen) => {
          start(alternative, chosen);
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
          disabled={disabled}
          question={confirm.question}
          note={confirm.note}
          confirmLabel={confirm.label}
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
