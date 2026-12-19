import { PROVIDERS, type AiSettings } from "@cv-guider/core";
import type { KeyTest } from "../../ai/use-key-test.ts";
import { Button } from "../../ui/Button.tsx";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";
import { Notice } from "../../ui/Notice.tsx";

interface KeyStatusProps {
  settings: AiSettings;
  test: KeyTest;
  onTest: () => void;
  onChange: () => void;
  onForget: () => void;
}

export function KeyStatus({
  settings,
  test,
  onTest,
  onChange,
  onForget,
}: KeyStatusProps) {
  const { provider, apiKey, model, remember } = settings;
  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
        <dt className="text-stone-500">Provider</dt>
        <dd>{PROVIDERS[provider].name}</dd>
        <dt className="text-stone-500">Key</dt>
        <dd>ends in {apiKey.slice(-4)}</dd>
        <dt className="text-stone-500">Model</dt>
        <dd>{model}</dd>
        <dt className="text-stone-500">Kept</dt>
        <dd>{remember ? "on this device" : "until you close this tab"}</dd>
      </dl>
      {test.state === "running" && (
        <Notice>Testing your key with {PROVIDERS[provider].name}...</Notice>
      )}
      {test.state === "works" && (
        <Notice>It works: {PROVIDERS[provider].name} answered.</Notice>
      )}
      {test.state === "failed" && (
        <Notice tone="warning">{test.message}</Notice>
      )}
      <div className="flex flex-wrap gap-2">
        <Button disabled={test.state === "running"} onClick={onTest}>
          Test my key
        </Button>
        <Button onClick={onChange}>Change</Button>
        <ConfirmButton
          variant="danger"
          question="Forget your key?"
          note="It's deleted from this browser. To use the AI again, you add a key again."
          confirmLabel="Yes, forget my key"
          onConfirm={onForget}
        >
          Forget my key
        </ConfirmButton>
      </div>
    </>
  );
}
