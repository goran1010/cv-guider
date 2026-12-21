import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { CV_TEXT_LIMIT } from "../../core/index.ts";
import { FieldFrame, inputClass } from "../fields/FieldFrame.tsx";
import { FileDrop, FileDropHint } from "../sharedComponents/FileDrop.tsx";
import {
  readSourceFile,
  SourceFileError,
} from "../../utils/sourceFiles/readSourceFile.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { Section } from "../sharedComponents/Section.tsx";

const number = new Intl.NumberFormat("en-US");

interface CvTextProps {
  text: string;
  onChange: (text: string) => void;
  onNext: () => void;
}

function CvText({ text, onChange, onNext }: CvTextProps) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState<string>();
  const [readFrom, setReadFrom] = useState<string>();
  const [fileProblem, setFileProblem] = useState<string>();
  const [textProblem, setTextProblem] = useState<string>();

  async function open(file: File) {
    setFileProblem(undefined);
    setTextProblem(undefined);
    setReadFrom(undefined);
    setReading(file.name);
    try {
      onChange(await readSourceFile(file));
      setReadFrom(file.name);
    } catch (error) {
      if (!(error instanceof SourceFileError)) throw error;
      setFileProblem(error.message);
    } finally {
      setReading(undefined);
    }
  }

  function goOn() {
    const { length } = text.trim();
    if (length === 0) {
      setTextProblem("Choose a file or paste the text of your CV first.");
    } else if (length > CV_TEXT_LIMIT) {
      setTextProblem(
        `Too long: at most ${number.format(CV_TEXT_LIMIT)} characters, and this has ${number.format(length)}. Take out what a new CV won't need.`,
      );
    } else {
      onNext();
    }
  }

  return (
    <Section title="1. The text of your CV">
      <FileDrop
        input={input}
        label="CV file"
        isBusy={reading !== undefined}
        onFile={(file) => void open(file)}
        onSeveralFiles={() => {
          setFileProblem("Choose one file at a time.");
        }}
      >
        <Button
          disabled={reading !== undefined}
          onClick={() => {
            input.current?.click();
          }}
        >
          <FileUp />
          Choose a file
        </Button>
        <FileDropHint fileName={reading} />
      </FileDrop>
      {fileProblem !== undefined && (
        <Notice tone="warning">{fileProblem}</Notice>
      )}
      {readFrom !== undefined && (
        <Notice>
          <span className="break-words">
            This is the text of {readFrom}. Look it over: columns and tables can
            come out mixed up. The file itself stays on your device.
          </span>
        </Notice>
      )}
      <form
        aria-label="The text of your CV"
        className="space-y-3"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          goOn();
        }}
      >
        <FieldFrame
          label="Text"
          required
          hint="From a file, or pasted here. It's only for the import, and isn't kept once you're done."
          messages={textProblem === undefined ? [] : [textProblem]}
        >
          {({ id, describedBy, invalid }) => (
            <textarea
              id={id}
              rows={12}
              className={`${inputClass} field-sizing-content max-h-[60vh] min-h-64`}
              value={text}
              readOnly={reading !== undefined}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              onChange={(event) => {
                setTextProblem(undefined);
                onChange(event.currentTarget.value);
              }}
            />
          )}
        </FieldFrame>
        <Button
          type="submit"
          variant="primary"
          disabled={reading !== undefined}
        >
          Go on
        </Button>
      </form>
    </Section>
  );
}

export { CvText };
