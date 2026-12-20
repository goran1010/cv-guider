import { KeyRound } from "lucide-react";
import { useState } from "react";
import { useAiSettings, useAiSettingsStore } from "../../ai/hooks.ts";
import { useKeyTest } from "../../ai/use-key-test.ts";
import { useCvItCameFrom } from "../../from-cv.ts";
import { nextStep } from "../../next-step.ts";
import { Notice } from "../../ui/Notice.tsx";
import { Section } from "../../ui/Section.tsx";
import { useWorkspace } from "../../workspace/hooks.ts";
import { KeyForm } from "./KeyForm.tsx";
import { KeyStatus } from "./KeyStatus.tsx";

export function AiKey() {
  const store = useAiSettingsStore();
  const settings = useAiSettings();
  const [editing, setEditing] = useState(false);
  const [wasFormClosed, setWasFormClosed] = useState(false);
  const [rememberFailed, setRememberFailed] = useState(false);
  const { test, run, reset } = useKeyTest();
  const workspace = useWorkspace();
  const cv = useCvItCameFrom();
  const next = cv
    ? { to: cv.to, label: `Go on with ${cv.name}` }
    : nextStep(workspace);

  const closeForm = () => {
    setEditing(false);
    setWasFormClosed(true);
  };

  return (
    <Section id="ai" title="AI key" icon={KeyRound}>
      <p>
        CVGuider's AI runs on your own free key. Your browser sends requests
        straight to the provider you choose. The key stays in this browser: it
        isn't in your backups, and CVGuider never sees it.
      </p>
      {settings === null || editing ? (
        <KeyForm
          initial={settings}
          canRemember={store.canRemember}
          onSave={(next) => {
            const saved = store.save(next);
            setRememberFailed(next.remember && !saved.remember);
            closeForm();
            void run(saved);
          }}
          onCancel={settings === null ? undefined : closeForm}
        />
      ) : (
        <KeyStatus
          settings={settings}
          isAfterForm={wasFormClosed}
          test={test}
          next={next}
          onTest={() => void run(settings)}
          onChange={() => {
            reset();
            setEditing(true);
          }}
          onForget={() => {
            reset();
            store.forget();
            setRememberFailed(false);
          }}
        />
      )}
      {rememberFailed && (
        <Notice tone="warning">
          This browser's storage is full, so the key is kept only until you
          close this tab.
        </Notice>
      )}
    </Section>
  );
}
