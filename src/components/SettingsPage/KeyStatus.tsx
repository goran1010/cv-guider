import { useEffect, useRef } from "react";
import type { KeyTest } from "./useKeyTest.ts";
import { PROVIDERS, type AiSettings } from "../../core/index.ts";
import type { NextStep } from "../../utils/nextStep.ts";
import { Button, ButtonLink } from "../sharedComponents/Button.tsx";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";

interface KeyStatusProps {
  settings: AiSettings;
  // in the place of the form that was just filled in
  isAfterForm: boolean;
  test: KeyTest;
  // where to go on once the key works
  next: NextStep;
  onTest: () => void;
  onChange: () => void;
  onForget: () => void;
}

export function KeyStatus({
  settings,
  isAfterForm,
  test,
  next,
  onTest,
  onChange,
  onForget,
}: KeyStatusProps) {
  const { provider, apiKey, model, remember } = settings;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // the form is much longer, so the page may have moved past this
    if (isAfterForm) box.current?.focus();
  }, [isAfterForm]);

  return (
    <div ref={box} tabIndex={-1} className="space-y-3 outline-none">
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
        <>
          <Notice>It works: {PROVIDERS[provider].name} answered.</Notice>
          <ButtonLink to={next.to} variant="primary">
            {next.label}
          </ButtonLink>
        </>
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
    </div>
  );
}
