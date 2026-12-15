import { useState } from "react";
import { Button } from "../ui/Button.tsx";
import { useIssues, type IssuePath } from "../workspace/hooks.ts";
import { inputClass } from "./FieldShell.tsx";
import { moveItem, type Update } from "./update.ts";

interface StringListFieldProps {
  label: string;
  itemLabel: string;
  addLabel: string;
  hint?: string;
  items: string[];
  update: Update<string[]>;
  path: IssuePath;
}

// one text area per entry, for sentences such as highlights
export function StringListField({
  label,
  itemLabel,
  addLabel,
  hint,
  items,
  update,
  path,
}: StringListFieldProps) {
  const issues = useIssues();
  const [added, setAdded] = useState<number | null>(null);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-stone-800">
        {label}
        <span className="font-normal text-stone-500"> (optional)</span>
      </legend>
      {hint !== undefined && <p className="text-xs text-stone-500">{hint}</p>}
      <ol className="flex flex-col gap-2">
        {items.map((item, index) => {
          const blank = item.trim() === "" && index !== added;
          const invalid = blank && issues.at([...path, index]).length > 0;
          const name = `${itemLabel} ${String(index + 1)}`;
          return (
            // entries have no identity of their own; they're controlled inputs
            // eslint-disable-next-line react-x/no-array-index-key
            <li key={index} className="flex flex-col gap-1">
              <div className="flex items-start gap-1">
                <textarea
                  aria-label={name}
                  rows={1}
                  autoFocus={index === added}
                  className={`${inputClass} field-sizing-content`}
                  value={item}
                  aria-invalid={invalid}
                  onBlur={() => {
                    setAdded(null);
                  }}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    update((current) =>
                      current.map((entry, at) =>
                        at === index ? value : entry,
                      ),
                    );
                  }}
                />
                <Button
                  variant="quiet"
                  aria-label={`Move ${name} up`}
                  disabled={index === 0}
                  onClick={() => {
                    update((current) => moveItem(current, index, index - 1));
                  }}
                >
                  ↑
                </Button>
                <Button
                  variant="quiet"
                  aria-label={`Move ${name} down`}
                  disabled={index === items.length - 1}
                  onClick={() => {
                    update((current) => moveItem(current, index, index + 1));
                  }}
                >
                  ↓
                </Button>
                <Button
                  variant="quiet"
                  aria-label={`Remove ${name}`}
                  onClick={() => {
                    update((current) =>
                      current.filter((_, at) => at !== index),
                    );
                  }}
                >
                  ×
                </Button>
              </div>
              {invalid && (
                <p className="text-xs font-medium text-red-700">
                  Empty: write something or remove it.
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <div>
        <Button
          onClick={() => {
            setAdded(items.length);
            update((current) => [...current, ""]);
          }}
        >
          {addLabel}
        </Button>
      </div>
    </fieldset>
  );
}
