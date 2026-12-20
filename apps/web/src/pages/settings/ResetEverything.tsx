import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useAiSettingsStore } from "../../ai/hooks.ts";
import { Notice } from "../../ui/Notice.tsx";
import { Section } from "../../ui/Section.tsx";
import { useWorkspaceStore } from "../../workspace/hooks.ts";
import { ConfirmWithBackup } from "../ConfirmWithBackup.tsx";

export function ResetEverything({ onReset }: { onReset: () => void }) {
  const store = useWorkspaceStore();
  const aiSettingsStore = useAiSettingsStore();
  const [isDone, setIsDone] = useState(false);
  return (
    <Section title="Reset everything" icon={RotateCcw} tone="red">
      <p>
        Puts the app back to how it was on your first visit: your info, CVs,
        advice and AI key are deleted from this browser, and the advice from The
        Odin Project is there again as it came.
      </p>
      <ConfirmWithBackup
        variant="danger"
        question="Reset everything?"
        note="Your info, CVs, advice and AI key are deleted from this browser, and the app keeps no copy anywhere else. A backup has all of it except the key."
        confirmLabel="Yes, reset everything"
        onConfirm={() => {
          store.reset();
          aiSettingsStore.forget();
          setIsDone(true);
          onReset();
        }}
      >
        Reset everything
      </ConfirmWithBackup>
      {isDone && <Notice>Everything is as on your first visit.</Notice>}
    </Section>
  );
}
