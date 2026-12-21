import { FileUp, Link, StickyNote } from "lucide-react";
import { useRef, useState } from "react";
import { useAiSettings } from "../../customHooks/useAiSettings.ts";
import {
  newFile,
  newLink,
  newNote,
  PROVIDERS,
  takeWordForWord,
  type ArticleDetails,
  type Resource,
  type SourceText,
  type Workspace,
} from "../../core/index.ts";
import { FileDrop, FileDropHint } from "../sharedComponents/FileDrop.tsx";
import {
  readSourceFile,
  SourceFileError,
  titleFromFileName,
} from "../../utils/sourceFiles/readSourceFile.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { useWorkspaceStore } from "../../customHooks/useWorkspace.ts";
import { LinkForm } from "./LinkForm.tsx";
import { SourceForm, type SourceAction } from "./SourceForm.tsx";
import { isReadable, type SourceReader } from "./useSourceReader.ts";

type SourceKind = "article" | "file" | "note";

type Step =
  // after: the form that was open, to put the keyboard back on its button
  | { name: "choose"; problem?: string; after?: SourceKind }
  | { name: "enter-link" }
  | { name: "paste-article"; url: string }
  | { name: "read-file"; fileName: string }
  | { name: "check-file"; fileName: string; text: SourceText }
  | { name: "write-note" };

interface PickSourceProps {
  // the file being read
  fileName: string | undefined;
  problem: string | undefined;
  focusOn: SourceKind | undefined;
  onArticle: () => void;
  onNote: () => void;
  onFile: (file: File) => void;
  onSeveralFiles: () => void;
}

function PickSource({
  fileName,
  problem,
  focusOn,
  onArticle,
  onNote,
  onFile,
  onSeveralFiles,
}: PickSourceProps) {
  const input = useRef<HTMLInputElement>(null);
  const isReading = fileName !== undefined;
  return (
    <div className="space-y-3">
      <FileDrop
        input={input}
        label="Source file"
        isBusy={isReading}
        onFile={onFile}
        onSeveralFiles={onSeveralFiles}
      >
        <Button
          autoFocus={focusOn === "article"}
          disabled={isReading}
          onClick={onArticle}
        >
          <Link />
          Add an article
        </Button>
        <Button
          autoFocus={focusOn === "file"}
          disabled={isReading}
          onClick={() => {
            input.current?.click();
          }}
        >
          <FileUp />
          Add a file
        </Button>
        <Button
          autoFocus={focusOn === "note"}
          disabled={isReading}
          onClick={onNote}
        >
          <StickyNote />
          Add a note
        </Button>
        <FileDropHint fileName={fileName} />
      </FileDrop>
      {problem !== undefined && <Notice tone="warning">{problem}</Notice>}
    </div>
  );
}

interface AddSourceProps {
  reader: SourceReader;
  onAdded: (resourceId: string) => void;
  // to the card of a source that's there already
  onShow: (resourceId: string) => void;
}

export function AddSource({ reader, onAdded, onShow }: AddSourceProps) {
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
    toResource: (text: SourceText, details: ArticleDetails) => Resource,
  ): SourceAction => ({
    label: "See what the AI takes from it",
    onSubmit: (text, details) => {
      const resource = toResource(text, details);
      add(resource);
      if (settings && !reader.isBusy && isReadable(resource)) {
        reader.read(resource, settings);
      }
    },
  });

  async function openFile(file: File) {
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

  if (step.name === "enter-link") {
    return (
      <div className="rounded-lg border border-stone-200 bg-white p-4">
        <LinkForm
          onLink={(url) => {
            setStep({ name: "paste-article", url });
          }}
          onShow={(resourceId) => {
            setStep({ name: "choose" });
            onShow(resourceId);
          }}
          onCancel={() => {
            setStep({ name: "choose", after: "article" });
          }}
        />
      </div>
    );
  }
  if (step.name === "paste-article") {
    const { url } = step;
    return (
      <div className="rounded-lg border border-stone-200 bg-white p-4">
        <SourceForm
          label="Add an article"
          textHint="Open the page, select the article and paste it here."
          hint={
            provider === null
              ? "The AI needs a free key of your own to read it."
              : `When the AI reads it, the title, author, date and text go to ${provider}.`
          }
          article={{ url }}
          actions={[
            addAndRead((text, details) => newLink(text, { ...details, url })),
          ]}
          onCancel={() => {
            setStep({ name: "choose", after: "article" });
          }}
        />
      </div>
    );
  }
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
            addAndRead((text) => newNote(text)),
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
      onArticle={() => {
        setStep({ name: "enter-link" });
      }}
      onNote={() => {
        setStep({ name: "write-note" });
      }}
      onFile={(file) => void openFile(file)}
      onSeveralFiles={() => {
        setStep({ name: "choose", problem: "Add one file at a time." });
      }}
    />
  );
}
