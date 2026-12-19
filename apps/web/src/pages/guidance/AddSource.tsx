import {
  newFile,
  newNote,
  PROVIDERS,
  takeWordForWord,
  type Resource,
  type SourceText,
  type Workspace,
} from "@cv-guider/core";
import { useRef, useState } from "react";
import { useAiSettings } from "../../ai/hooks.ts";
import {
  readSourceFile,
  SOURCE_FILE_TYPES,
  SourceFileError,
  titleFromFileName,
} from "../../source-files/read-source-file.ts";
import { Button } from "../../ui/Button.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { useWorkspaceStore } from "../../workspace/hooks.ts";
import { SourceForm, type SourceAction } from "./SourceForm.tsx";
import { isReadable, type SourceReader } from "./use-source-reader.ts";

type Step =
  // after: the form that was open, to put the keyboard back on its button
  | { name: "choose"; problem?: string; after?: "note" | "file" }
  | { name: "read-file"; fileName: string }
  | { name: "check-file"; fileName: string; text: SourceText }
  | { name: "write-note" };

interface PickSourceProps {
  // the file being read
  fileName: string | undefined;
  problem: string | undefined;
  focusOn: "note" | "file" | undefined;
  onNote: () => void;
  onFiles: (files: FileList) => void;
}

function PickSource({
  fileName,
  problem,
  focusOn,
  onNote,
  onFiles,
}: PickSourceProps) {
  const input = useRef<HTMLInputElement>(null);
  const [isOver, setIsOver] = useState(false);
  const isReading = fileName !== undefined;

  return (
    <div className="space-y-3">
      <div
        className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-dashed p-4 ${isOver ? "border-accent-700 bg-accent-50" : "border-stone-300"}`}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => {
          setIsOver(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsOver(false);
          if (!isReading) onFiles(event.dataTransfer.files);
        }}
      >
        <Button
          autoFocus={focusOn === "note"}
          disabled={isReading}
          onClick={onNote}
        >
          Add a note
        </Button>
        <Button
          autoFocus={focusOn === "file"}
          disabled={isReading}
          onClick={() => {
            input.current?.click();
          }}
        >
          Add a file
        </Button>
        <input
          ref={input}
          type="file"
          accept={SOURCE_FILE_TYPES}
          aria-label="Source file"
          hidden
          onChange={(event) => {
            const field = event.currentTarget;
            if (field.files) onFiles(field.files);
            field.value = "";
          }}
        />
        <p role="status" className="text-sm break-words text-stone-600">
          {isReading ? (
            `Getting the text out of ${fileName}...`
          ) : (
            <>
              PDF, Word, text or Markdown.
              <span className="pointer-coarse:hidden">
                {" "}
                You can also drop it here.
              </span>
            </>
          )}
        </p>
      </div>
      {problem !== undefined && <Notice tone="warning">{problem}</Notice>}
    </div>
  );
}

interface AddSourceProps {
  reader: SourceReader;
  onAdded: (resourceId: string) => void;
}

export function AddSource({ reader, onAdded }: AddSourceProps) {
  const store = useWorkspaceStore();
  const settings = useAiSettings();
  const [step, setStep] = useState<Step>({ name: "choose" });

  // saved before the AI reads it, so nothing that happens then can lose it
  const add = (
    resource: Resource,
    use: (workspace: Workspace) => Workspace = (workspace) => workspace,
  ) => {
    onAdded(resource.id);
    store.update((workspace) =>
      use({ ...workspace, resources: [...workspace.resources, resource] }),
    );
    setStep({ name: "choose" });
  };

  const addAndRead = (
    toResource: (text: SourceText) => Resource,
  ): SourceAction => ({
    label: "See what the AI takes from it",
    onSubmit: (text) => {
      const resource = toResource(text);
      add(resource);
      if (settings && !reader.isBusy && isReadable(resource)) {
        reader.read(resource, settings);
      }
    },
  });

  async function openFile(files: FileList) {
    const [file] = files;
    if (file === undefined) return;
    if (files.length > 1) {
      setStep({ name: "choose", problem: "Add one file at a time." });
      return;
    }
    const { name: fileName } = file;
    setStep({ name: "read-file", fileName });
    try {
      const content = await readSourceFile(file);
      const title = titleFromFileName(fileName);
      setStep({ name: "check-file", fileName, text: { title, content } });
    } catch (error) {
      if (!(error instanceof SourceFileError)) throw error;
      setStep({ name: "choose", problem: error.message });
    }
  }

  const provider = settings && PROVIDERS[settings.provider].name;

  if (step.name === "write-note") {
    return (
      <div className="rounded-lg border border-stone-200 bg-white p-4">
        <SourceForm
          label="Add a note"
          textHint="Paste it or type it in: a message, part of a page, notes from a talk."
          hint={
            provider === null
              ? "The AI needs a free key of your own to read it. Until you have one, you can use it word for word."
              : `When the AI reads it, the text goes to ${provider}, so leave out anything private.`
          }
          actions={[
            addAndRead(newNote),
            {
              label: "Use it word for word",
              wordForWord: true,
              onSubmit: (text) => {
                const note = newNote(text);
                add(note, (workspace) => takeWordForWord(workspace, note.id));
              },
            },
          ]}
          onCancel={() => {
            setStep({ name: "choose", after: "note" });
          }}
        />
      </div>
    );
  }
  if (step.name === "check-file") {
    const { fileName, text } = step;
    return (
      <div className="rounded-lg border border-stone-200 bg-white p-4">
        <SourceForm
          label={`Add ${fileName}`}
          textHint="This is what the app found in the file. Look it over: tables and columns can come out mixed up."
          hint={
            provider === null
              ? "The AI needs a free key of your own to read it. The file itself stays on your device."
              : `When the AI reads it, this text goes to ${provider}, so take out anything private. The file itself stays on your device.`
          }
          initial={text}
          actions={[addAndRead((checked) => newFile(checked, fileName))]}
          onCancel={() => {
            setStep({ name: "choose", after: "file" });
          }}
        />
      </div>
    );
  }
  return (
    <PickSource
      fileName={step.name === "read-file" ? step.fileName : undefined}
      problem={step.name === "choose" ? step.problem : undefined}
      focusOn={step.name === "choose" ? step.after : undefined}
      onNote={() => {
        setStep({ name: "write-note" });
      }}
      onFiles={(files) => void openFile(files)}
    />
  );
}
