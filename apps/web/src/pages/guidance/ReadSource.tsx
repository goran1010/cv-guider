import { PROVIDERS } from "@cv-guider/core";
import { AiProgress } from "../../ai/AiProgress.tsx";
import { useAiSettings } from "../../ai/hooks.ts";
import { NeedsKey } from "../../ai/NeedsKey.tsx";
import { Button } from "../../ui/Button.tsx";
import type { ReadableSource, SourceReader } from "./use-source-reader.ts";

interface ReadSourceProps {
  resource: ReadableSource;
  reader: SourceReader;
}

export function ReadSource({ resource, reader }: ReadSourceProps) {
  const settings = useAiSettings();
  const status = reader.statusOf(resource);

  if (settings === null) return <NeedsKey />;
  if (status.state !== "idle") {
    return (
      <AiProgress
        status={status}
        disabled={reader.isBusy}
        howToShorten="Add it as two or three shorter notes."
        onCancel={reader.cancel}
        onRetry={(chosen) => {
          reader.read(resource, chosen);
        }}
      />
    );
  }
  return (
    <div className="space-y-1">
      <Button
        variant="primary"
        disabled={reader.isBusy}
        onClick={() => {
          reader.read(resource, settings);
        }}
      >
        See what the AI takes from it
      </Button>
      <p className="text-xs text-stone-500">
        {reader.isBusy
          ? "It's still reading another source."
          : `The text goes to ${PROVIDERS[settings.provider].name}.`}
      </p>
    </div>
  );
}
