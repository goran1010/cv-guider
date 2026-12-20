import { useAiSettingsStore } from "../../ai/hooks.ts";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";
import { Section } from "../../ui/Section.tsx";
import { useWorkspaceStore } from "../../workspace/hooks.ts";

export function DeleteEverything({ onDeleted }: { onDeleted: () => void }) {
  const store = useWorkspaceStore();
  const aiSettingsStore = useAiSettingsStore();
  return (
    <Section title="Delete everything">
      <p>
        Removes your profile, CVs, guidance and AI key from this browser, and
        starts again with the default guidelines. Download a backup first if you
        may want them back. The key isn't in it.
      </p>
      <ConfirmButton
        variant="danger"
        question="Delete all your data?"
        note="Your profile, CVs, guidance and AI key are deleted from this browser, and the app keeps no copy anywhere else. This can't be undone."
        confirmLabel="Yes, delete all my data"
        onConfirm={() => {
          store.reset();
          aiSettingsStore.forget();
          onDeleted();
        }}
      >
        Delete all my data
      </ConfirmButton>
    </Section>
  );
}
