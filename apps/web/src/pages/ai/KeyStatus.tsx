import { PROVIDERS, type AiSettings } from "@cv-guider/core";
import { Button } from "../../ui/Button.tsx";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";

interface KeyStatusProps {
  settings: AiSettings;
  onChange: () => void;
  onForget: () => void;
}

export function KeyStatus({ settings, onChange, onForget }: KeyStatusProps) {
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
      <div className="flex flex-wrap gap-2">
        <Button onClick={onChange}>Change</Button>
        <ConfirmButton
          variant="danger"
          confirmLabel="Yes, forget my key"
          onConfirm={onForget}
        >
          Forget my key
        </ConfirmButton>
      </div>
    </>
  );
}
