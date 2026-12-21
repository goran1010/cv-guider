import { X } from "lucide-react";
import { useId, useState } from "react";
import { useIssues, type IssuePath } from "../../customHooks/useWorkspace.ts";
import { inputClass } from "./FieldFrame.tsx";
import type { Update } from "../../utils/update.ts";

interface TagsFieldProps {
  label: string;
  hint?: string;
  placeholder?: string;
  items: string[];
  update: Update<string[]>;
  path: IssuePath;
}

function addTo(items: string[], entries: string[]): string[] {
  const next = [...items];
  for (const entry of entries.map((value) => value.trim())) {
    const known = next.some(
      (item) => item.toLowerCase() === entry.toLowerCase(),
    );
    if (entry !== "" && !known) next.push(entry);
  }
  return next;
}

// short names (technologies, skills): typed one at a time, added on Enter or a comma
export function TagsField({
  label,
  hint,
  placeholder,
  items,
  update,
  path,
}: TagsFieldProps) {
  const id = useId();
  const [pending, setPending] = useState("");
  const issues = useIssues();
  const messages = items.flatMap((_, index) =>
    issues.at([...path, index]).map((issue) => issue.message),
  );

  function commit(entries: string[]) {
    if (entries.every((entry) => entry.trim() === "")) return;
    update((current) => addTo(current, entries));
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-stone-800">
        {label}
        <span className="font-normal text-stone-500"> (optional)</span>
      </label>
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={label}>
          {items.map((item) => (
            <li
              key={item}
              className="flex items-center gap-1 rounded-full bg-stone-100 py-0.5 pr-1 pl-2.5 text-sm"
            >
              {item}
              <button
                type="button"
                className="rounded-full p-1 text-stone-500 hover:bg-stone-200 hover:text-stone-900"
                aria-label={`Remove ${item}`}
                onClick={() => {
                  update((current) =>
                    current.filter((entry) => entry !== item),
                  );
                }}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id}
        className={`${inputClass} max-w-80`}
        value={pending}
        placeholder={placeholder}
        autoComplete="off"
        aria-describedby={hint === undefined ? undefined : `${id}-hint`}
        onChange={(event) => {
          const parts = event.currentTarget.value.split(",");
          const rest = parts.pop() ?? "";
          if (parts.length > 0) commit(parts);
          setPending(rest);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit([pending]);
            setPending("");
          }
        }}
        onBlur={() => {
          commit([pending]);
          setPending("");
        }}
      />
      <p id={`${id}-hint`} className="text-xs text-stone-500">
        {hint ?? "Press Enter or type a comma after each one."}
      </p>
      {messages.length > 0 && (
        <p className="text-xs font-medium text-red-700">
          {[...new Set(messages)].join(" ")}
        </p>
      )}
    </div>
  );
}
