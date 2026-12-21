import { AiProgress } from "../ai/AiProgress.tsx";
import { useAiSettings } from "../../customHooks/useAiSettings.ts";
import { NeedsKey } from "../ai/NeedsKey.tsx";
import {
  costOfReplacing,
  partsOf,
  PROVIDERS,
  type AiSettings,
} from "../../core/index.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";
import { replaceNote } from "./utils/lossNote.ts";
import type { ReadableSource, SourceReader } from "./useSourceReader.ts";

function whatHappens(text: string, { provider }: AiSettings): string {
  const { name, freeTokensPerMinute } = PROVIDERS[provider];
  const parts = partsOf(text);
  if (parts === 1) return `The text goes to ${name}.`;
  return `The text goes to ${name}, in ${String(parts)} parts because it's long.${
    freeTokensPerMinute === undefined
      ? ""
      : ` On the free plan that takes about ${String(parts)} minutes.`
  }`;
}

interface ReadSourceProps {
  resource: ReadableSource;
  reader: SourceReader;
}

// for a source the AI hasn't read: the button, the wait, and what went wrong
export function ReadSource({ resource, reader }: ReadSourceProps) {
  const settings = useAiSettings();
  const status = reader.statusOf(resource);

  if (settings === null) return <NeedsKey />;
  if (status.state !== "idle") {
    return <ReadingStatus resource={resource} reader={reader} />;
  }
  return (
    <div className="space-y-1">
      <Button
        variant="ai"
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
          : whatHappens(resource.content, settings)}
      </p>
    </div>
  );
}

export function ReadingStatus({ resource, reader }: ReadSourceProps) {
  const status = reader.statusOf(resource);
  if (status.state === "idle") return null;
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

// for a source that already gave guidelines: asks first when something would be lost
export function ReadAgain({
  resource,
  reader,
  label,
}: ReadSourceProps & { label: string }) {
  const settings = useAiSettings();
  const note = replaceNote(costOfReplacing(useWorkspace(), resource.id));
  if (settings === null) return null;

  const read = () => {
    reader.read(resource, settings);
  };
  return note === undefined ? (
    <Button disabled={reader.isBusy} onClick={read}>
      {label}
    </Button>
  ) : (
    <ConfirmButton
      question={`Have the AI read "${resource.title}" again?`}
      confirmLabel="Yes, read it"
      note={note}
      disabled={reader.isBusy}
      onConfirm={read}
    >
      {label}
    </ConfirmButton>
  );
}
