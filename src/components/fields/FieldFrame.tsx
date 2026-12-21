import { useId, type ReactNode } from "react";
import { NoteList } from "./NoteList.tsx";
import type { FieldNote } from "../../contextData/FieldNotesContext.ts";

export interface FieldControl {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
}

interface FieldFrameProps {
  label: string;
  hint?: string | undefined;
  required?: boolean;
  messages?: readonly string[];
  notes?: readonly FieldNote[];
  children: (control: FieldControl) => ReactNode;
}

// a control with its label, hint and messages, tied together for screen readers
export function FieldFrame({
  label,
  hint,
  required = false,
  messages = [],
  notes = [],
  children,
}: FieldFrameProps) {
  const id = useId();
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  const issueId = messages.length > 0 ? `${id}-issues` : undefined;
  const notesId = notes.length > 0 ? `${id}-notes` : undefined;
  const describedBy =
    [hintId, issueId, notesId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-stone-800">
        {label}
        {!required && (
          <span className="font-normal text-stone-500"> (optional)</span>
        )}
      </label>
      {children({ id, describedBy, invalid: messages.length > 0 })}
      {hint !== undefined && (
        <p id={hintId} className="text-xs text-stone-500">
          {hint}
        </p>
      )}
      {issueId !== undefined && (
        <p id={issueId} className="text-xs font-medium text-red-700">
          {messages.join(" ")}
        </p>
      )}
      <NoteList id={`${id}-notes`} notes={notes} />
    </div>
  );
}

export const inputClass =
  "w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 aria-invalid:border-red-500";
