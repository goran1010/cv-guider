import { useEffect, useId, useRef } from "react";
import type { CvDraft, Profile } from "../../core/index.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { counted } from "./utils/counted.ts";
import { thingsToCheck } from "./utils/draftNotes.ts";
import { WrittenBy } from "./WrittenBy.tsx";

export interface DecisionProps {
  onUse: () => void;
  onKeep: () => void;
}

export function SuggestionDecision({ onUse, onKeep }: DecisionProps) {
  return (
    <>
      <Button variant="ai" onClick={onUse}>
        Use this version
      </Button>
      <Button onClick={onKeep}>Keep mine</Button>
    </>
  );
}

interface SuggestionCardProps extends DecisionProps {
  // the CV as it would be
  suggested: CvDraft;
  profile: Profile;
  // whether it has just come in, which is where the person goes on
  isNew: boolean;
  // where the preview isn't in view
  onSee: (() => void) | undefined;
}

// the CV the AI wrote, until the person decides on it
export function SuggestionCard({
  suggested,
  profile,
  isNew,
  onSee,
  ...decision
}: SuggestionCardProps) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const checks = thingsToCheck(suggested, profile);
  const { approach, writtenBy } = suggested;
  // a plan lists these among its questions
  const requests = approach === undefined ? (writtenBy?.requests ?? []) : [];

  useEffect(() => {
    if (isNew) heading.current?.focus();
  }, [isNew, writtenBy?.at]);

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-lg border-2 border-indigo-700 bg-white p-4 text-sm text-stone-700"
    >
      <div>
        <h2
          ref={heading}
          id={headingId}
          tabIndex={-1}
          className="text-lg font-semibold text-stone-900"
        >
          The AI's version is ready
        </h2>
        <p className="mt-1">
          It's in the preview, where you can switch between it and your own.
          Your CV hasn't changed.
        </p>
      </div>
      {checks.length > 0 && (
        <details>
          <summary>{counted(checks.length, "thing")} in it to check</summary>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {checks.map(({ message }, index) => (
              <li key={`${String(index)} ${message}`}>{message}</li>
            ))}
          </ul>
        </details>
      )}
      {requests.map((request) => (
        <Notice key={request}>{request}</Notice>
      ))}
      <div className="flex flex-wrap gap-2">
        <SuggestionDecision {...decision} />
        {onSee !== undefined && (
          <Button variant="quiet" onClick={onSee}>
            See it
          </Button>
        )}
      </div>
      {writtenBy !== undefined && <WrittenBy {...writtenBy} />}
    </section>
  );
}
