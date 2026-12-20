import type { LlmClient } from "@cv-guider/core";
import { useState, type ReactNode } from "react";
import { AiRun } from "../../ai/AiRun.tsx";
import { FieldFrame, inputClass } from "../../fields/FieldFrame.tsx";
import { Button } from "../../ui/Button.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { useAiInputProblems } from "./use-ai-input-problems.ts";

const LONGEST_INSTRUCTION = 500;

export interface Suggested<Part, Result> {
  // the part the AI was given
  before: Part;
  result: Result;
}

interface ChangeWithAiProps<Part, Result> {
  // the part of the CV, as its heading names it
  title: string;
  draftIndex: number;
  current: Part;
  // whether there's nothing to change yet, so the AI writes it
  isEmpty?: boolean;
  suggestions: readonly string[];
  // a fact that could be new, and where it goes, as the end of "add it to ..."
  factExample: string;
  factsLink: ReactNode;
  ask: (
    client: LlmClient,
    instruction: string,
    signal: AbortSignal,
  ) => Promise<Result>;
  isChanged: (suggested: Suggested<Part, Result>) => boolean;
  onApply: (suggested: Suggested<Part, Result>) => void;
  // shows the result beside what's there
  review: (
    suggested: Suggested<Part, Result>,
    actions: { onApply: () => void; onDiscard: () => void },
  ) => ReactNode;
}

// An instruction to the AI about one part of a CV. What comes back is shown before it
// replaces anything.
export function ChangeWithAi<
  Part,
  Result extends { notFollowed?: string | undefined },
>(props: ChangeWithAiProps<Part, Result>) {
  const { title, isEmpty = false, onApply } = props;
  const label = isEmpty ? "Write these with AI" : "Change with AI";
  const [state, setState] = useState<"closed" | "open" | "applied">("closed");
  if (state === "open") {
    return (
      <OpenPanel
        {...props}
        onApply={(suggested) => {
          onApply(suggested);
          setState("applied");
        }}
        onClose={() => {
          setState("closed");
        }}
      />
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        aria-label={`${label}: ${title}`}
        autoFocus={state === "applied"}
        onClick={() => {
          setState("open");
        }}
      >
        {label}
      </Button>
      {state === "applied" && (
        <p role="status" className="text-sm text-stone-600">
          Applied. You can still change every word.
        </p>
      )}
    </div>
  );
}

function OpenPanel<Part, Result extends { notFollowed?: string | undefined }>({
  title,
  draftIndex,
  current,
  isEmpty = false,
  suggestions,
  factExample,
  factsLink,
  ask,
  isChanged,
  onApply,
  review,
  onClose,
}: ChangeWithAiProps<Part, Result> & { onClose: () => void }) {
  const problems = useAiInputProblems(draftIndex);
  const [instruction, setInstruction] = useState(
    isEmpty ? (suggestions[0] ?? "") : "",
  );
  const [suggested, setSuggested] = useState<Suggested<Part, Result> | null>(
    null,
  );

  if (suggested !== null && isChanged(suggested)) {
    return review(suggested, {
      onApply: () => {
        onApply(suggested);
      },
      onDiscard: () => {
        setSuggested(null);
      },
    });
  }
  return (
    <div
      role="group"
      aria-label={`Change ${title} with AI`}
      className="flex flex-col gap-3 rounded-md border border-stone-300 bg-white p-3"
    >
      <FieldFrame
        label={isEmpty ? "What should the AI write?" : "What should change?"}
        hint="In this part of the CV only. You see the result before it replaces anything."
        required
      >
        {({ id, describedBy }) => (
          <textarea
            id={id}
            rows={2}
            autoFocus
            maxLength={LONGEST_INSTRUCTION}
            className={`${inputClass} field-sizing-content max-h-60 min-h-14`}
            value={instruction}
            aria-describedby={describedBy}
            onChange={(event) => {
              setInstruction(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      <p className="text-xs text-stone-600">
        It only uses what your profile says. If you have something new to tell,
        such as {factExample}, add it to {factsLink} first.
      </p>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((suggestion) => (
          <Button
            key={suggestion}
            variant="quiet"
            className="border border-dashed border-stone-300"
            onClick={() => {
              setInstruction(suggestion);
            }}
          >
            {suggestion}
          </Button>
        ))}
      </div>
      {suggested !== null && (
        <Notice tone="warning">
          {suggested.result.notFollowed ??
            "The AI left everything as it is. Try saying what should change in other words."}
        </Notice>
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AiRun
          label="Suggest a change"
          disabled={instruction.trim() === ""}
          problems={problems}
          work={async (client, signal) => ({
            before: current,
            result: await ask(client, instruction.trim(), signal),
          })}
          onDone={setSuggested}
        />
        <Button variant="quiet" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
