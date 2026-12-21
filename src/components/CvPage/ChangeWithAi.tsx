import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { AiRun } from "../ai/AiRun.tsx";
import type { LlmClient } from "../../core/index.ts";
import { FieldFrame, inputClass } from "../fields/FieldFrame.tsx";
import { Button } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { useAiInputProblems } from "./useAiInputProblems.ts";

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
>({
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
}: ChangeWithAiProps<Part, Result>) {
  const problems = useAiInputProblems(draftIndex);
  const field = useRef<HTMLTextAreaElement>(null);
  const [instruction, setInstruction] = useState(
    isEmpty ? (suggestions[0] ?? "") : "",
  );
  const [suggested, setSuggested] = useState<Suggested<Part, Result> | null>(
    null,
  );
  const [isApplied, setIsApplied] = useState(false);
  // the buttons that were pressed go with the suggestion, and the keyboard's place with them
  const [decisions, setDecisions] = useState(0);
  useEffect(() => {
    if (decisions > 0) field.current?.focus();
  }, [decisions]);

  if (suggested !== null && isChanged(suggested)) {
    return review(suggested, {
      onApply: () => {
        onApply(suggested);
        setInstruction("");
        setIsApplied(true);
        setSuggested(null);
        setDecisions(decisions + 1);
      },
      onDiscard: () => {
        setSuggested(null);
        setDecisions(decisions + 1);
      },
    });
  }
  return (
    <div
      role="group"
      aria-label={`Change ${title} with AI`}
      className="flex flex-col gap-3"
    >
      <FieldFrame
        label={isEmpty ? "What should the AI write?" : "What should change?"}
        required
      >
        {({ id, describedBy }) => (
          <textarea
            id={id}
            ref={field}
            rows={2}
            maxLength={LONGEST_INSTRUCTION}
            className={`${inputClass} field-sizing-content max-h-60 min-h-14`}
            value={instruction}
            aria-describedby={describedBy}
            onChange={(event) => {
              setInstruction(event.currentTarget.value);
              setIsApplied(false);
            }}
          />
        )}
      </FieldFrame>
      <p className="text-xs text-stone-600">
        It only uses what your info says. If you have something new to tell,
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
      {isApplied && (
        <Notice>
          It's on your CV. You can still change every word under{" "}
          <Link className="underline" to="?">
            Edit
          </Link>
          , or ask for something else.
        </Notice>
      )}
      <AiRun
        label="Suggest a change"
        disabled={instruction.trim() === ""}
        problems={problems}
        work={async (client, signal) => ({
          before: current,
          result: await ask(client, instruction.trim(), signal),
        })}
        onDone={(next) => {
          setIsApplied(false);
          setSuggested(next);
        }}
      />
    </div>
  );
}
