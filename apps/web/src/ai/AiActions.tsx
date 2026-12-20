import type { AiSettings } from "@cv-guider/core";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { useFromThisCv } from "../from-cv.ts";
import { Button } from "../ui/Button.tsx";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { Notice } from "../ui/Notice.tsx";
import type { AiAction } from "./ai-action.ts";
import { AiProgress } from "./AiProgress.tsx";
import { useAiSettings } from "./hooks.ts";
import { NeedsKey } from "./NeedsKey.tsx";
import { useAiTask } from "./use-ai-task.ts";

export interface InputProblem {
  text: string;
  // where to fix it, when that's another page
  to?: string;
}

function Problems({ problems }: { problems: readonly InputProblem[] }) {
  const fromThisCv = useFromThisCv();
  return (
    <Notice tone="warning">
      <p>Before the AI can help with this CV:</p>
      <ul className="mt-1 list-disc pl-5">
        {problems.map(({ text, to }) => (
          <li key={text}>
            {to === undefined ? (
              text
            ) : (
              <Link className="underline" to={to} state={fromThisCv}>
                {text}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Notice>
  );
}

interface ActionButtonProps {
  action: AiAction;
  onStart: (choseAlternative: boolean) => void;
}

function ActionButton({
  action: { label, variant, disabled = false, confirm },
  onStart,
}: ActionButtonProps) {
  if (confirm === undefined) {
    return (
      <Button
        variant={variant ?? "primary"}
        disabled={disabled}
        onClick={() => {
          onStart(false);
        }}
      >
        {label}
      </Button>
    );
  }
  return (
    <ConfirmButton
      variant={variant ?? "secondary"}
      disabled={disabled}
      question={confirm.question}
      note={confirm.note}
      confirmLabel={confirm.label}
      onConfirm={() => {
        onStart(false);
      }}
      alternative={
        confirm.alternativeLabel === undefined
          ? undefined
          : {
              label: confirm.alternativeLabel,
              onConfirm: () => {
                onStart(true);
              },
            }
      }
    >
      {label}
    </ConfirmButton>
  );
}

export interface AiActionsProps {
  actions: readonly AiAction[];
  // what stands in the way of running them
  problems?: readonly InputProblem[] | undefined;
  // what may go wrong with these settings, though it's worth a try
  warning?: ((settings: AiSettings) => string | undefined) | undefined;
}

// the buttons for AI tasks that don't run side by side, with everything around them: the
// key they need, the wait and what went wrong
export function AiActions({ actions, problems = [], warning }: AiActionsProps) {
  const settings = useAiSettings();
  const area = useRef<HTMLDivElement>(null);
  // kept for "Try again"
  const [last, setLast] = useState({ label: "", choseAlternative: false });
  const { status, run, cancel } = useAiTask((finish: () => void) => {
    finish();
  });

  if (settings === null) return <NeedsKey />;
  if (problems.length > 0) return <Problems problems={problems} />;
  const start = (
    action: AiAction,
    choseAlternative: boolean,
    chosen: AiSettings = settings,
  ) => {
    // the button goes while it runs, and the keyboard's place with it
    area.current?.focus();
    setLast({ label: action.label, choseAlternative });
    void run(chosen, action.run(choseAlternative));
  };
  const lastAction = actions.find(({ label }) => label === last.label);
  const warningText = warning?.(settings);
  return (
    <div ref={area} tabIndex={-1} className="space-y-3 outline-none">
      {status.state !== "idle" ? (
        <AiProgress
          status={status}
          disabled={lastAction?.disabled ?? false}
          howToShorten="Shorten the job description or turn off some guidelines, and try again."
          onCancel={cancel}
          onRetry={(chosen) => {
            if (lastAction) start(lastAction, last.choseAlternative, chosen);
          }}
        />
      ) : (
        <>
          {warningText !== undefined && (
            <Notice tone="warning">{warningText}</Notice>
          )}
          <div className="flex flex-wrap gap-2">
            {actions.map((action) => (
              <ActionButton
                key={action.label}
                action={action}
                onStart={(choseAlternative) => {
                  start(action, choseAlternative);
                }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
