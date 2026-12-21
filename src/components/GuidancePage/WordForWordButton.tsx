import {
  takeWordForWord,
  WORD_FOR_WORD_LIMIT,
  type Resource,
} from "../../core/index.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { useWorkspaceStore } from "../../customHooks/useWorkspace.ts";

export function WordForWordButton({ resource }: { resource: Resource }) {
  const store = useWorkspaceStore();
  if (
    resource.kind !== "note" ||
    resource.content.length > WORD_FOR_WORD_LIMIT
  ) {
    return null;
  }
  return (
    <Button
      onClick={() => {
        store.update((workspace) => takeWordForWord(workspace, resource.id));
      }}
    >
      Use it word for word
    </Button>
  );
}
