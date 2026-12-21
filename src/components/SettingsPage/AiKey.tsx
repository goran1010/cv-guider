import { KeyRound } from "lucide-react";
import { useState } from "react";
import {
  useAiSettings,
  useAiSettingsStore,
} from "../../customHooks/useAiSettings.ts";
import { KEY_IS_FREE } from "../../utils/keyCost.ts";
import { useKeyTest } from "./useKeyTest.ts";
import { nextStep } from "../../utils/nextStep.ts";
import { Notice } from "../sharedComponents/Notice.tsx";
import { Section } from "../sharedComponents/Section.tsx";
import { useWayBack } from "../../customHooks/useWayBack.ts";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";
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
  const back = useWayBack();
  const next = back
    ? { to: back.to, label: `Go on with ${back.name}` }
    : nextStep(workspace);

  const closeForm = () => {
    setEditing(false);
    setWasFormClosed(true);
  };

  return (
    <Section id="ai" title="AI key" icon={KeyRound}>
      {settings === null && (
        <p>
          The AI runs on a key of your own: a code that lets the app use Groq's
          or Google's AI with your account there.{" "}
          <strong className="font-medium text-stone-900">{KEY_IS_FREE}</strong>{" "}
          When a day's free use is up, the AI stops until later. You aren't
          charged.
        </p>
      )}
      <p>
        Your browser sends requests straight to the provider you choose. The key
        stays in this browser: it isn't in your backups, and CVGuider never sees
        it. Treat it like a password.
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
