import {
  SOURCE_TEXT_LIMIT,
  textUpTo,
  withoutContactDetails,
  WORD_FOR_WORD_LIMIT,
  type SourceText,
} from "@cv-guider/core";
import { useRef, useState } from "react";
import { FieldFrame, inputClass } from "../../fields/FieldFrame.tsx";
import { Button } from "../../ui/Button.tsx";
import { ContactDetailsNote } from "./ContactDetailsNote.tsx";

const textSchema = textUpTo(SOURCE_TEXT_LIMIT);
const number = new Intl.NumberFormat("en-US");

export interface SourceAction {
  label: string;
  // the text goes to the AI as it is with every request, so it has to be short
  wordForWord?: boolean;
  onSubmit: (text: SourceText) => void;
}

function contentProblem(
  content: string,
  wordForWord: boolean,
): string | undefined {
  if (content === "") return "Write or paste the text first.";
  if (wordForWord && content.length > WORD_FOR_WORD_LIMIT) {
    return `Too long to use word for word: at most ${number.format(WORD_FOR_WORD_LIMIT)} characters, and this has ${number.format(content.length)}.`;
  }
  const problem = textSchema.safeParse(content).error?.issues[0]?.message;
  return problem && `${problem}. Keep the part about CVs.`;
}

interface SourceFormProps {
  label: string;
  textHint?: string;
  hint?: string;
  initial?: SourceText;
  // Enter in the title does the first one
  actions: [SourceAction, ...SourceAction[]];
  onCancel: () => void;
}

export function SourceForm({
  label,
  textHint,
  hint,
  initial = { title: "", content: "" },
  actions,
  onCancel,
}: SourceFormProps) {
  const [title, setTitle] = useState(initial.title);
  const [content, setContent] = useState(initial.content);
  const [problems, setProblems] = useState<{
    title?: string | undefined;
    content?: string | undefined;
  }>(() => ({
    // a file can bring too much
    content:
      initial.content === ""
        ? undefined
        : contentProblem(initial.content, false),
  }));
  const textArea = useRef<HTMLTextAreaElement>(null);

  const submit = ({ wordForWord = false, onSubmit }: SourceAction) => {
    const text = { title: title.trim(), content: content.trim() };
    const found = {
      title: text.title === "" ? "Give it a title first." : undefined,
      content: contentProblem(text.content, wordForWord),
    };
    setProblems(found);
    if (found.title === undefined && found.content === undefined) {
      onSubmit(text);
    }
  };

  return (
    <form
      aria-label={label}
      className="space-y-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit(actions[0]);
      }}
    >
      <FieldFrame
        label="Title"
        required
        hint="So you recognize it later."
        messages={problems.title === undefined ? [] : [problems.title]}
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            type="text"
            autoFocus
            autoComplete="off"
            className={inputClass}
            value={title}
            placeholder="Advice from my mentor"
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => {
              setTitle(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      <FieldFrame
        label="Text"
        required
        hint={textHint}
        messages={problems.content === undefined ? [] : [problems.content]}
      >
        {({ id, describedBy, invalid }) => (
          <textarea
            ref={textArea}
            id={id}
            rows={6}
            className={`${inputClass} field-sizing-content max-h-96 min-h-32`}
            value={content}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => {
              setContent(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      <ContactDetailsNote
        text={content}
        onTakeOut={() => {
          setContent(withoutContactDetails(content));
          textArea.current?.focus();
        }}
      />
      {hint !== undefined && <p className="text-sm text-stone-600">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {actions.map((action, index) => (
          <Button
            key={action.label}
            variant={index === 0 ? "primary" : "secondary"}
            onClick={() => {
              submit(action);
            }}
          >
            {action.label}
          </Button>
        ))}
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
