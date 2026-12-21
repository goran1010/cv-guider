import { TextAreaField } from "../fields/TextAreaField.tsx";
import {
  useUpdateProfile,
  useWorkspace,
} from "../../customHooks/useWorkspace.ts";

export function NotesEditor() {
  const { notes } = useWorkspace().profile;
  const updateProfile = useUpdateProfile();

  return (
    <TextAreaField
      label="Notes"
      rows={8}
      hint="Never printed on a CV."
      path={["profile", "notes"]}
      value={notes}
      onChange={(value) => {
        updateProfile((profile) => ({ ...profile, notes: value }));
      }}
    />
  );
}
