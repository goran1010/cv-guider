import { Check, CornerDownRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  changeSource,
  isWordForWord,
  recommendationsLost,
  removeSource,
  sourcesLinkedFrom,
  type GuidanceSource,
} from "../../core/index.ts";
import { formatPublished, siteOf } from "../../utils/format.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import { IconTile } from "../sharedComponents/IconTile.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { SummaryChevron } from "../sharedComponents/SummaryChevron.tsx";
import {
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { GuidelineItem } from "./GuidelineItem.tsx";
import { lossNote } from "./utils/lossNote.ts";
import { ReadAgain, ReadingStatus, ReadSource } from "./ReadSource.tsx";
import { cardId } from "./utils/showSource.ts";
import { sourceLook } from "./utils/sourceLook.ts";
import { SourceForm } from "./SourceForm.tsx";
import { SourceLink } from "./SourceLink.tsx";
import {
  isReadable,
  type ReadableSource,
  type SourceReader,
} from "./useSourceReader.ts";
import { WordForWordButton } from "./WordForWordButton.tsx";

type Resource = GuidanceSource["resource"];

function describeSource(resource: Resource): string {
  const { kind, author, published } = resource;
  if (kind === "note") return "Your note";
  if (kind === "file") return `Your file ${resource.fileName}`;
  const byline = [
    author,
    published === undefined ? undefined : formatPublished(published),
  ]
    .filter((part) => part !== undefined)
    .join(", ");
  return byline || (siteOf(resource.url) ?? "");
}

function SetAside({ ignored }: { ignored: NonNullable<Resource["ignored"]> }) {
  return (
    <details className="text-sm text-stone-600">
      <summary>Set aside from this source ({ignored.length})</summary>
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

function CountPill({
  source: { resource, guidelines },
  isReading,
}: {
  source: GuidanceSource;
  isReading: boolean;
}) {
  const base =
    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";
  const quiet = `${base} bg-stone-100 text-stone-700`;
  if (isReading) return <span className={quiet}>Reading it...</span>;
  if (guidelines.length === 0) {
    return resource.status === "analyzed" ? (
      <span className={quiet}>No guidelines</span>
    ) : (
      <span className={`${base} bg-amber-100 text-amber-900`}>
        Not read yet
      </span>
    );
  }
  const on = guidelines.filter(({ enabled }) => enabled).length;
  const isAllOn = on === guidelines.length;
  return (
    <span className={isAllOn ? `${base} bg-accent-50 text-accent-800` : quiet}>
      {isAllOn && <Check className="size-3.5" />}
      {on} of {guidelines.length} on
    </span>
  );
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
      article={source.kind === "url" ? source : undefined}
      actions={[
        {
          label: "Save",
          wordForWord,
          onSubmit: (text, details) => {
            store.update((workspace) =>
              changeSource(
                workspace,
                source.id,
                text,
                source.kind === "url" ? details : undefined,
              ),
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
      <summary>Show the text</summary>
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

  return (
    <ConfirmButton
      variant="danger"
      aria-label={`Delete source: ${resource.title}`}
      question={`Delete "${resource.title}"?`}
      note={["Its guidelines go too.", lossNote(lost(false), lost(true))]
        .filter((part) => part !== undefined)
        .join(" ")}
      confirmLabel="Yes, delete it"
      option={
        linked === 0
          ? undefined
          : {
              label: `Also delete the ${linked === 1 ? "article" : `${String(linked)} articles`} it links`,
            }
      }
      onConfirm={(withLinked) => {
        store.update((current) =>
          removeSource(current, resource.id, { withLinked }),
        );
      }}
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

  return (
    <li className="space-y-3">
      <details
        id={cardId(resource.id)}
        className="group rounded-lg border border-stone-200 bg-white"
        open={open}
        onToggle={(event) => {
          setOpen(event.currentTarget.open);
        }}
      >
        <summary
          ref={summaryRef}
          className="flex items-center gap-3 rounded-lg px-4 py-3 hover:bg-stone-50"
        >
          <SummaryChevron />
          <IconTile {...sourceLook(resource)} />
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="min-w-0">
              <span className="block font-medium">{title}</span>
              {description !== "" && (
                <span className="block text-sm text-stone-500">
                  {description}
                </span>
              )}
            </span>
            <CountPill source={source} isReading={isReading} />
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
          {isReadable(resource) && form === "open" && (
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
              {isReadable(resource) && !isReading && (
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
          <p className="flex items-center gap-1.5 text-sm text-stone-600">
            <CornerDownRight className="size-4 shrink-0" />
            Linked from {title}
          </p>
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
