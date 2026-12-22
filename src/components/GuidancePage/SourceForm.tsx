import { useRef, useState } from "react";
import {
  publishedSchema,
  SOURCE_TEXT_LIMIT,
  textUpTo,
  withoutContactDetails,
  WORD_FOR_WORD_LIMIT,
  type ArticleDetails,
  type SourceText,
} from "../../core/index.ts";
import { FieldFrame, inputClass } from "../fields/FieldFrame.tsx";
import { Button } from "../sharedComponents/Button.tsx";
import { ContactDetailsNote } from "../sharedComponents/ContactDetailsNote.tsx";
import { SourceLink } from "./SourceLink.tsx";

const textSchema = textUpTo(SOURCE_TEXT_LIMIT);
const number = new Intl.NumberFormat("en-US");

export interface SourceAction {
  label: string;
  // the text goes to the AI as it is with every request, so it has to be short
  wordForWord?: boolean;
  // the details are empty for anything but an article
  onSubmit: (text: SourceText, details: ArticleDetails) => void;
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

interface LineFieldProps {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  problem?: string | undefined;
}

function LineField({
  label,
  hint,
  value,
  onChange,
  required = false,
  autoFocus = false,
  placeholder,
  problem,
}: LineFieldProps) {
  return (
    <FieldFrame
      label={label}
      required={required}
      hint={hint}
      messages={problem === undefined ? [] : [problem]}
    >
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          type="text"
          autoFocus={autoFocus}
          autoComplete="off"
          className={inputClass}
          value={value}
          placeholder={placeholder}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onChange={(event) => {
            onChange(event.currentTarget.value);
          }}
        />
      )}
    </FieldFrame>
  );
}

interface SourceFormProps {
  label: string;
  textHint?: string;
  hint?: string;
  initial?: SourceText | undefined;
  // the page the text is from, which adds fields for who wrote it and when
  article?: (ArticleDetails & { url: string }) | undefined;
  // Enter in a field does the first one
  actions: [SourceAction, ...SourceAction[]];
  onCancel: () => void;
}

export function SourceForm({
  label,
  textHint,
  hint,
  initial = { title: "", content: "" },
  article,
  actions,
  onCancel,
}: SourceFormProps) {
  const [title, setTitle] = useState(initial.title);
  const [content, setContent] = useState(initial.content);
  const [author, setAuthor] = useState(article?.author ?? "");
  const [published, setPublished] = useState(article?.published ?? "");
  const [problems, setProblems] = useState<{
    title?: string | undefined;
    content?: string | undefined;
    published?: string | undefined;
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
    const by = author.trim();
    const when = published.trim();
    const found = {
      title: text.title === "" ? "Give it a title first." : undefined,
      content: contentProblem(text.content, wordForWord),
      published:
        when === "" || publishedSchema.safeParse(when).success
          ? undefined
          : "Write it like 2024, 2024-05 or 2024-05-17, or leave it empty.",
    };
    setProblems(found);
    if (Object.values(found).some((problem) => problem !== undefined)) return;
    onSubmit(text, {
      ...(by === "" ? {} : { author: by }),
      ...(when === "" ? {} : { published: when }),
    });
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
      {article !== undefined && <SourceLink url={article.url} />}
      <LineField
        label="Title"
        required
        autoFocus
        hint="So you recognize it later."
        placeholder={
          article === undefined ? "Advice from my mentor" : "How to write a CV"
        }
        value={title}
        onChange={setTitle}
        problem={problems.title}
      />
      {article !== undefined && (
        <div className="grid gap-3 sm:grid-cols-2">
          <LineField label="Author" value={author} onChange={setAuthor} />
          <LineField
            label="Published"
            hint="Old advice may be out of date, so the AI looks at this."
            placeholder="YYYY, YYYY-MM or YYYY-MM-DD"
            value={published}
            onChange={setPublished}
            problem={problems.published}
          />
        </div>
      )}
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
            {...(index === 0
              ? { type: "submit", variant: "primary" }
              : {
                  onClick: () => {
                    submit(action);
                  },
                })}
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
