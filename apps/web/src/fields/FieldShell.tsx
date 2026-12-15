import { useId, useState, type ReactNode } from "react";
import { useIssues, type IssuePath } from "../workspace/hooks.ts";

export interface FieldProps {
  label: string;
  path: IssuePath;
  hint?: string;
  required?: boolean;
}

interface FieldShellProps extends FieldProps {
  value: string | undefined;
  children: (control: {
    id: string;
    describedBy: string | undefined;
    invalid: boolean;
    onBlur: () => void;
  }) => ReactNode;
}

// blank required fields stay quiet until the user has been in them; everything else
// that's wrong shows as soon as there's text
export function FieldShell({
  label,
  path,
  hint,
  required = false,
  value,
  children,
}: FieldShellProps) {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const blank = (value ?? "").trim() === "";
  const messages = useIssues()
    .at(path)
    .map((issue) => (blank ? "Required" : issue.message));
  const shown = !blank || touched ? [...new Set(messages)] : [];
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  const issueId = shown.length > 0 ? `${id}-issues` : undefined;
  const describedBy = [hintId, issueId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-stone-800">
        {label}
        {!required && (
          <span className="font-normal text-stone-500"> (optional)</span>
        )}
      </label>
      {children({
        id,
        describedBy,
        invalid: shown.length > 0,
        onBlur: () => {
          setTouched(true);
        },
      })}
      {hint !== undefined && (
        <p id={hintId} className="text-xs text-stone-500">
          {hint}
        </p>
      )}
      {issueId !== undefined && (
        <p id={issueId} className="text-xs font-medium text-red-700">
          {shown.join(" ")}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  "w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 aria-invalid:border-red-500";
