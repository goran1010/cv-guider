import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAiSettingsStore } from "../../customHooks/useAiSettings.ts";
import { Notice } from "../sharedComponents/Notice.tsx";
import { Section } from "../sharedComponents/Section.tsx";
import { useWorkspaceStore } from "../../customHooks/useWorkspace.ts";
import { ConfirmWithBackup } from "../sharedComponents/ConfirmWithBackup.tsx";
import { forgetImport } from "../ImportPage/utils/importSession.ts";

export function ResetEverything({ onReset }: { onReset: () => void }) {
  const store = useWorkspaceStore();
  const aiSettingsStore = useAiSettingsStore();
  const [resets, setResets] = useState(0);
  const done = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // the sections above change their height, which moves the page
    if (resets > 0) done.current?.focus();
  }, [resets]);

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
          forgetImport();
          setResets((count) => count + 1);
          onReset();
        }}
      >
        Reset everything
      </ConfirmWithBackup>
      {resets > 0 && (
        <div ref={done} tabIndex={-1} className="outline-none">
          <Notice>Everything is as on your first visit.</Notice>
        </div>
      )}
    </Section>
  );
}
