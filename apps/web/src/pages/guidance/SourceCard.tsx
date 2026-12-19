import {
  changeSource,
  httpUrlSchema,
  isWordForWord,
  recommendationsLost,
  removeSource,
  sourcesLinkedFrom,
  type GuidanceSource,
} from "@cv-guider/core";
import { useEffect, useRef, useState } from "react";
import { formatPublished } from "../../format.ts";
import { Button } from "../../ui/Button.tsx";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { useWorkspace, useWorkspaceStore } from "../../workspace/hooks.ts";
import { GuidelineItem } from "./GuidelineItem.tsx";
import { lossNote } from "./loss-note.ts";
import { ReadAgain, ReadingStatus, ReadSource } from "./ReadSource.tsx";
import { SourceForm } from "./SourceForm.tsx";
import {
  isReadable,
  type ReadableSource,
  type SourceReader,
} from "./use-source-reader.ts";
import { WordForWordButton } from "./WordForWordButton.tsx";

type Resource = GuidanceSource["resource"];

function describeSource(resource: Resource): string {
  const { kind, author, published } = resource;
  if (kind === "note") return "Your note";
  if (kind === "file") return `Your file ${resource.fileName}`;
  return [
    author,
    published === undefined ? undefined : formatPublished(published),
  ]
    .filter((part) => part !== undefined)
    .join(", ");
}

// a restored backup can hold any text here, so only a web address becomes a link
function SourceLink({ url }: { url: string }) {
  if (!httpUrlSchema.safeParse(url).success) return null;
  return (
    <a
      className="text-sm font-medium text-accent-700 underline hover:text-accent-800"
      href={url}
      target="_blank"
      rel="noreferrer"
    >
      Read it on {new URL(url).hostname.replace(/^www\./, "")}
    </a>
  );
}

function SetAside({ ignored }: { ignored: NonNullable<Resource["ignored"]> }) {
  return (
    <details className="text-sm text-stone-600">
      <summary className="cursor-pointer">
        Set aside from this source ({ignored.length})
      </summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {ignored.map(({ advice, reason }) => (
          <li key={`${advice} ${reason}`}>
            {advice}
            <span className="block text-stone-500">{reason}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function countText(
  { resource, guidelines }: GuidanceSource,
  isReading: boolean,
): string {
  if (isReading) return "Reading it...";
  if (guidelines.length === 0) {
    return resource.status === "analyzed" ? "No guidelines" : "Not read yet";
  }
  const on = guidelines.filter(({ enabled }) => enabled).length;
  return `${String(on)} of ${String(guidelines.length)} on`;
}

function ChangeSource({
  source,
  wordForWord,
  onClose,
}: {
  source: ReadableSource;
  wordForWord: boolean;
  onClose: () => void;
}) {
  const store = useWorkspaceStore();
  return (
    <SourceForm
      label={`Change ${source.title}`}
      initial={source}
      actions={[
        {
          label: "Save",
          wordForWord,
          onSubmit: (content) => {
            store.update((workspace) =>
              changeSource(workspace, source.id, content),
            );
            onClose();
          },
        },
      ]}
      onCancel={onClose}
    />
  );
}

function SourceText({ text }: { text: string }) {
  return (
    <details className="text-sm text-stone-600">
      <summary className="cursor-pointer">Show the text</summary>
      <p className="mt-2 break-words whitespace-pre-line">{text}</p>
    </details>
  );
}

// advice that starts off until the person has looked at it
function DatedNote({ guidelines }: Pick<GuidanceSource, "guidelines">) {
  const { length } = guidelines.filter(
    ({ origin, enabled, changed, caveat }) =>
      origin === "extracted" && !enabled && !changed && caveat !== undefined,
  );
  if (length === 0) return null;
  return (
    <p className="text-sm text-stone-600">
      {length === 1
        ? "One of them is off for now, since the advice may be out of date. Turn it on if it still fits."
        : `${String(length)} of them are off for now, since the advice may be out of date. Turn on the ones that still fit.`}
    </p>
  );
}

function DeleteSource({ resource }: { resource: Resource }) {
  const store = useWorkspaceStore();
  const workspace = useWorkspace();
  const linked = sourcesLinkedFrom(workspace.resources, resource.id).length;
  const lost = (withLinked: boolean) =>
    recommendationsLost(
      workspace,
      removeSource(workspace, resource.id, { withLinked }),
    );

  const remove = (withLinked: boolean) => () => {
    store.update((current) =>
      removeSource(current, resource.id, { withLinked }),
    );
  };
  return (
    <ConfirmButton
      variant="danger"
      aria-label={`Delete source: ${resource.title}`}
      confirmLabel={
        linked === 0
          ? "Yes, delete it and its guidelines"
          : `Delete it and the ${linked === 1 ? "article" : `${String(linked)} articles`} it links`
      }
      note={lossNote(lost(false), lost(true))}
      onConfirm={remove(true)}
      alternative={
        linked === 0
          ? undefined
          : { label: "Delete only this one", onConfirm: remove(false) }
      }
    >
      Delete source
    </ConfirmButton>
  );
}

interface SourceCardProps {
  source: GuidanceSource;
  reader: SourceReader;
  // just added: it opens, and the keyboard goes on from there
  isNew?: boolean;
}

export function SourceCard({ source, reader, isNew = false }: SourceCardProps) {
  const { resource, guidelines, linked } = source;
  const [open, setOpen] = useState(isNew);
  const summaryRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (isNew) summaryRef.current?.focus();
  }, [isNew]);
  const { title, summary, ignored = [], error } = resource;
  const [form, setForm] = useState<"unopened" | "open" | "closed">("unopened");
  const description = describeSource(resource);
  const wordForWord = isWordForWord(source);
  const isRead = resource.status === "analyzed" && isReadable(resource);
  const isUnread = !isRead && guidelines.length === 0 && isReadable(resource);
  // the text was changed after the guidelines were taken from it
  const isStale = !isRead && !isUnread && !wordForWord && isReadable(resource);
  const isReading = reader.statusOf(resource).state === "running";
  const canChange = isReadable(resource) && resource.kind !== "url";

  return (
    <li className="space-y-3">
      <details
        className="group rounded-lg border border-stone-200 bg-white"
        open={open}
        onToggle={(event) => {
          setOpen(event.currentTarget.open);
        }}
      >
        <summary
          ref={summaryRef}
          className="flex cursor-pointer gap-x-3 px-4 py-3"
        >
          <span
            aria-hidden="true"
            className="inline-block self-start text-stone-400 transition-transform group-open:rotate-90"
          >
            ▸
          </span>
          <span className="flex flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-medium">{title}</span>
            {description !== "" && (
              <span className="text-sm text-stone-500">{description}</span>
            )}
            <span className="ml-auto text-sm text-stone-500">
              {countText(source, isReading)}
            </span>
          </span>
        </summary>
        <div className="space-y-3 border-t border-stone-200 px-4 py-4">
          {error !== undefined && <Notice tone="warning">{error}</Notice>}
          {!isUnread && isReadable(resource) && (
            <ReadingStatus resource={resource} reader={reader} />
          )}
          {isStale && (
            <Notice tone="warning">
              You changed the text after the AI read it. This is from the
              earlier text.
            </Notice>
          )}
          {isStale && !isReading && form !== "open" && (
            <ReadAgain
              resource={resource}
              reader={reader}
              label="Read it again"
            />
          )}
          {(isRead || isStale) && (
            <h3 className="font-semibold">What the AI took from it</h3>
          )}
          {summary !== undefined && <p className="text-stone-700">{summary}</p>}
          {resource.kind === "url" && <SourceLink url={resource.url} />}
          {wordForWord && (
            <p className="text-sm text-stone-600">
              The AI follows this note word for word:
            </p>
          )}
          {isRead && <DatedNote guidelines={guidelines} />}
          {isUnread && <ReadSource resource={resource} reader={reader} />}
          {!isUnread && guidelines.length === 0 && (
            <p className="text-sm text-stone-600">No guidelines from it.</p>
          )}
          {guidelines.length > 0 && (
            <ul className="divide-y divide-stone-100">
              {guidelines.map((guideline) => (
                <GuidelineItem
                  key={guideline.id}
                  guideline={guideline}
                  isNote={wordForWord}
                />
              ))}
            </ul>
          )}
          {ignored.length > 0 && <SetAside ignored={ignored} />}
          {isReadable(resource) && !wordForWord && form !== "open" && (
            <SourceText text={resource.content} />
          )}
          {guidelines.length === 0 && !isReading && form !== "open" && (
            <WordForWordButton resource={resource} />
          )}
          {canChange && form === "open" && (
            <ChangeSource
              source={resource}
              wordForWord={wordForWord}
              onClose={() => {
                setForm("closed");
              }}
            />
          )}
          {form !== "open" && (
            <div className="flex flex-wrap items-start gap-2 border-t border-stone-200 pt-3">
              {canChange && !isReading && (
                <Button
                  autoFocus={form === "closed"}
                  onClick={() => {
                    setForm("open");
                  }}
                >
                  {resource.kind === "note"
                    ? "Change the note"
                    : "Change the text"}
                </Button>
              )}
              {(isRead || wordForWord) &&
                isReadable(resource) &&
                !isReading && (
                  <ReadAgain
                    resource={resource}
                    reader={reader}
                    label={
                      wordForWord
                        ? "See what the AI takes from it"
                        : "Read it again"
                    }
                  />
                )}
              <span className="ml-auto">
                <DeleteSource resource={resource} />
              </span>
            </div>
          )}
        </div>
      </details>
      {linked.length > 0 && (
        <div className="ml-4 space-y-2 border-l-2 border-stone-200 pl-4">
          <p className="text-sm text-stone-600">Linked from {title}</p>
          <ul aria-label={`Linked from ${title}`} className="space-y-3">
            {linked.map((entry) => (
              <SourceCard
                key={entry.resource.id}
                source={entry}
                reader={reader}
              />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
