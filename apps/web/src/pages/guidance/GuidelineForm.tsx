import { textUpTo } from "@cv-guider/core";
import { useState } from "react";
import { FieldFrame, inputClass } from "../../fields/FieldFrame.tsx";
import { Button } from "../../ui/Button.tsx";

const textSchema = textUpTo(500);

interface GuidelineFormProps {
  initialText: string;
  onSave: (text: string) => void;
  onCancel: () => void;
}

export function GuidelineForm({
  initialText,
  onSave,
  onCancel,
}: GuidelineFormProps) {
  const [text, setText] = useState(initialText);
  const [problem, setProblem] = useState<string>();

  return (
    <form
      className="space-y-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const result = textSchema.safeParse(text.trim());
        if (result.success) onSave(result.data);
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
