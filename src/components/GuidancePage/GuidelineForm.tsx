import { useState } from "react";
import {
  GUIDELINE_CATEGORIES,
  textUpTo,
  type Guideline,
  type GuidelineCategory,
} from "../../core/index.ts";
import { FieldFrame, inputClass } from "../fields/FieldFrame.tsx";
import { Button } from "../sharedComponents/Button.tsx";
import { CATEGORY_LABELS } from "./utils/categories.ts";

const textSchema = textUpTo(500);

type GuidelineContent = Pick<Guideline, "text" | "category">;

interface GuidelineFormProps {
  initial: GuidelineContent;
  // a source's guideline keeps the category it was given
  withCategory: boolean;
  onSave: (content: GuidelineContent) => void;
  onCancel: () => void;
}

export function GuidelineForm({
  initial,
  withCategory,
  onSave,
  onCancel,
}: GuidelineFormProps) {
  const [text, setText] = useState(initial.text);
  const [category, setCategory] = useState(initial.category);
  const [problem, setProblem] = useState<string>();

  return (
    <form
      className="space-y-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const result = textSchema.safeParse(text.trim());
        if (result.success) onSave({ text: result.data, category });
        else if (text.trim() === "") setProblem("Write the guideline first.");
        else setProblem(result.error.issues[0]?.message);
      }}
    >
      <FieldFrame
        label="Guideline"
        required
        hint="One rule, the way you'd tell it to a person."
        messages={problem === undefined ? [] : [problem]}
      >
        {({ id, describedBy, invalid }) => (
          <textarea
            id={id}
            rows={2}
            autoFocus
            className={`${inputClass} field-sizing-content max-h-96 min-h-16`}
            value={text}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => {
              setText(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      {withCategory && (
        <FieldFrame label="What it's about" required>
          {({ id, describedBy }) => (
            <select
              id={id}
              className={`${inputClass} max-w-64`}
              value={category}
              aria-describedby={describedBy}
              onChange={(event) => {
                setCategory(event.currentTarget.value as GuidelineCategory);
              }}
            >
              {GUIDELINE_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {CATEGORY_LABELS[option]}
                </option>
              ))}
            </select>
          )}
        </FieldFrame>
      )}
      <div className="flex gap-2">
        <Button type="submit" variant="primary">
          Save
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
