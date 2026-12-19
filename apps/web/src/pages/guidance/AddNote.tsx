import {
  newNote,
  PROVIDERS,
  takeWordForWord,
  type NoteContent,
  type Workspace,
} from "@cv-guider/core";
import { useState } from "react";
import { useAiSettings } from "../../ai/hooks.ts";
import { Button } from "../../ui/Button.tsx";
import { useWorkspaceStore } from "../../workspace/hooks.ts";
import { NoteForm } from "./NoteForm.tsx";
import { isReadable, type SourceReader } from "./use-source-reader.ts";

interface AddNoteProps {
  reader: SourceReader;
  onAdded: (noteId: string) => void;
}

export function AddNote({ reader, onAdded }: AddNoteProps) {
  const store = useWorkspaceStore();
  const settings = useAiSettings();
  const [adding, setAdding] = useState(false);

  // the note is saved before the AI reads it, so nothing that happens then can lose it
  const add = (
    content: NoteContent,
    use: (workspace: Workspace, noteId: string) => Workspace,
  ) => {
    const note = newNote(content);
    onAdded(note.id);
    store.update((workspace) =>
      use({ ...workspace, resources: [...workspace.resources, note] }, note.id),
    );
    setAdding(false);
    return note;
  };

  if (!adding) {
    return (
      <Button
        onClick={() => {
          setAdding(true);
        }}
      >
        Add a note
      </Button>
    );
  }
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4">
      <NoteForm
        label="Add a note"
        hint={
          settings === null
            ? "The AI needs a free key of your own to read it. Until you have one, you can use it word for word."
            : `When the AI reads it, the text goes to ${PROVIDERS[settings.provider].name}, so leave out anything private.`
        }
        actions={[
          {
            label: "See what the AI takes from it",
            onSubmit: (content) => {
              const note = add(content, (workspace) => workspace);
              if (settings && !reader.isBusy && isReadable(note)) {
                reader.read(note, settings);
              }
            },
          },
          {
            label: "Use it word for word",
            wordForWord: true,
            onSubmit: (content) => {
              add(content, takeWordForWord);
            },
          },
        ]}
        onCancel={() => {
          setAdding(false);
        }}
      />
    </div>
  );
}
