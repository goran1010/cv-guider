import { useState } from "react";
import { useAiSettings, useAiSettingsStore } from "../../ai/hooks.ts";
import { useKeyTest } from "../../ai/use-key-test.ts";
import { useCvItCameFrom } from "../../from-cv.ts";
import { nextStep } from "../../next-step.ts";
import { Notice } from "../../ui/Notice.tsx";
import { PageHeading } from "../../ui/PageHeading.tsx";
import { Section } from "../../ui/Section.tsx";
import { useWorkspace } from "../../workspace/hooks.ts";
import { KeyForm } from "./KeyForm.tsx";
import { KeyStatus } from "./KeyStatus.tsx";

export function AiPage() {
  const store = useAiSettingsStore();
  const settings = useAiSettings();
  const [editing, setEditing] = useState(false);
  const [rememberFailed, setRememberFailed] = useState(false);
  const { test, run, reset } = useKeyTest();
  const workspace = useWorkspace();
  const cv = useCvItCameFrom();
  const next = nextStep(cv ? { ...workspace, drafts: [cv] } : workspace);

  return (
    <div className="space-y-6">
      <PageHeading title="AI setup">
        CVGuider's AI runs on your own free key. Your browser sends requests
        straight to the provider you choose. The key stays in this browser: it
        isn't in your backups, and CVGuider never sees it.
      </PageHeading>

      <Section title="Your key">
        {settings === null || editing ? (
          <KeyForm
            initial={settings}
            canRemember={store.canRemember}
            onSave={(next) => {
              const saved = store.save(next);
              setRememberFailed(next.remember && !saved.remember);
              setEditing(false);
              void run(saved);
            }}
            onCancel={
              settings === null
                ? undefined
                : () => {
                    setEditing(false);
                  }
            }
          />
        ) : (
          <KeyStatus
            settings={settings}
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
    </div>
  );
}
