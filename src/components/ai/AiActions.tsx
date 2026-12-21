import { useRef, useState } from "react";
import { Link } from "react-router";
import type { AiSettings } from "../../core/index.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { useFromHere } from "../../customHooks/useWayBack.ts";
import type { AiAction } from "./utils/aiAction.ts";
import { AiProgress } from "./AiProgress.tsx";
import { useAiSettings } from "../../customHooks/useAiSettings.ts";
import { NeedsKey } from "./NeedsKey.tsx";
import { useAiTask } from "../../customHooks/useAiTask.ts";

export interface InputProblem {
  text: string;
  // where to fix it, when that's another page
  to?: string;
}

function Problems({ problems }: { problems: readonly InputProblem[] }) {
  const fromHere = useFromHere();
  return (
    <Notice tone="warning">
      <p>Before the AI can help with this CV:</p>
      <ul className="mt-1 list-disc pl-5">
        {problems.map(({ text, to }) => (
          <li key={text}>
            {to === undefined ? (
              text
            ) : (
              <Link className="underline" to={to} state={fromHere}>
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
  onStart: () => void;
}

function ActionButton({
  action: { label, variant, disabled = false, confirm },
  onStart,
}: ActionButtonProps) {
  if (confirm === undefined) {
    return (
      <Button variant={variant ?? "ai"} disabled={disabled} onClick={onStart}>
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
      onConfirm={onStart}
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
  // what to do about a request that turns out too large
  howToShorten?: string | undefined;
}

// the buttons for AI tasks that don't run side by side, with everything around them: the
// key they need, the wait and what went wrong
export function AiActions({
  actions,
  problems = [],
  warning,
  howToShorten = "Shorten the job description or turn off some guidelines, and try again.",
}: AiActionsProps) {
  const settings = useAiSettings();
  const area = useRef<HTMLDivElement>(null);
  // kept for "Try again"
  const [last, setLast] = useState("");
  const { status, run, cancel } = useAiTask((finish: () => void) => {
    finish();
  });

  if (settings === null) return <NeedsKey />;
  if (problems.length > 0) return <Problems problems={problems} />;
  const start = (action: AiAction, chosen: AiSettings = settings) => {
    // the button goes while it runs, and the keyboard's place with it
    area.current?.focus();
    setLast(action.label);
    void run(chosen, action.run);
  };
  const lastAction = actions.find(({ label }) => label === last);
  const warningText = warning?.(settings);
  return (
    <div ref={area} tabIndex={-1} className="space-y-3 outline-none">
      {status.state !== "idle" ? (
        <AiProgress
          status={status}
          disabled={lastAction?.disabled ?? false}
          howToShorten={howToShorten}
          onCancel={cancel}
          onRetry={(chosen) => {
            if (lastAction) start(lastAction, chosen);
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
                onStart={() => {
                  start(action);
                }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
