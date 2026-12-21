import {
  defaultPackChanges,
  recommendationsLost,
  restoreDefaultPack,
} from "../../core/index.ts";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import {
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { lossNote } from "./utils/lossNote.ts";
import { restoreNote } from "./utils/restoreNote.ts";

export function RestoreDefaults() {
  const store = useWorkspaceStore();
  const workspace = useWorkspace();
  const changes = restoreNote(defaultPackChanges(workspace));
  if (changes === undefined) return null;

  const lost = lossNote(
    recommendationsLost(workspace, restoreDefaultPack(workspace)),
  );
  return (
    <ConfirmButton
      question="Restore the default guidelines?"
      confirmLabel="Yes, restore them"
      note={lost === undefined ? changes : `${changes} ${lost}`}
      onConfirm={() => {
        store.update((current) => restoreDefaultPack(current));
      }}
    >
      Restore the default guidelines
    </ConfirmButton>
  );
}
