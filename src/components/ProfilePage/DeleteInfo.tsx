import { clearProfile, isEmptyProfile } from "../../core/index.ts";
import {
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { DeleteAll } from "../sharedComponents/DeleteAll.tsx";

export function DeleteInfo() {
  const { profile, drafts } = useWorkspace();
  const store = useWorkspaceStore();
  return (
    <DeleteAll
      things="info"
      isEmpty={isEmptyProfile(profile)}
      note={
        drafts.length === 0
          ? "That's every part of your info, not only this one. Your advice stays as it is."
          : "That's every part of your info, not only this one. Your CVs stay, but lose all that comes from it: your name, jobs, projects, skills and the rest."
      }
      onDelete={() => {
        store.update((current) => clearProfile(current));
      }}
    />
  );
}
