import { newNote, takeWordForWord, type Resource } from "@cv-guider/core";
import { useState } from "react";
import { Button } from "../../ui/Button.tsx";
import { useWorkspaceStore } from "../../workspace/hooks.ts";
import { NoteForm } from "./NoteForm.tsx";

export function AddNote({ onAdded }: { onAdded: (note: Resource) => void }) {
  const store = useWorkspaceStore();
  const [adding, setAdding] = useState(false);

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
        actions={[
          {
            label: "Use it word for word",
            wordForWord: true,
            onSubmit: (content) => {
              const note = newNote(content);
              onAdded(note);
              store.update((workspace) =>
                takeWordForWord(
                  {
                    ...workspace,
                    resources: [...workspace.resources, note],
                  },
                  note.id,
                ),
              );
              setAdding(false);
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
