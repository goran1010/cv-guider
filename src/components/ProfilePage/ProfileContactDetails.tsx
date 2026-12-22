import {
  profileFreeText,
  profileWithoutContactDetails,
} from "../../core/index.ts";
import {
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { ContactDetailsNote } from "../sharedComponents/ContactDetailsNote.tsx";

// Basics never go to the AI; the rest of Your info does
export function ProfileContactDetails() {
  const store = useWorkspaceStore();
  const { profile } = useWorkspace();

  return (
    <ContactDetailsNote
      text={profileFreeText(profile).join("\n")}
      where="your descriptions and notes"
      onTakeOut={() => {
        store.update((current) => ({
          ...current,
          profile: profileWithoutContactDetails(current.profile),
        }));
      }}
    />
  );
}
