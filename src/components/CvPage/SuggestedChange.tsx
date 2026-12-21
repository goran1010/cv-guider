import { useId, type ReactNode } from "react";
import { NoteList } from "../fields/NoteList.tsx";
import { Button } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";

interface SuggestedChangeProps {
  title: string;
  notFollowed: string | undefined;
  factsLink: ReactNode;
  // why it can't be used any more
  outdated?: string | undefined;
  // whether the part has been edited since the AI was asked
  isEdited: boolean;
  onApply: () => void;
  onDiscard: () => void;
  children: ReactNode;
}

export function SuggestedChange({
  title,
  notFollowed,
  factsLink,
  outdated,
  isEdited,
  onApply,
  onDiscard,
  children,
}: SuggestedChangeProps) {
  return (
    <div
      role="group"
      aria-label={`Suggested change to ${title}`}
      className="flex flex-col gap-3"
    >
      {notFollowed !== undefined && (
        <Notice tone="warning">
          <p>{notFollowed}</p>
          <p className="mt-1">If a fact is missing, add it to {factsLink}.</p>
        </Notice>
      )}
      <Notice>
        {outdated ?? "Your CV stays as it is until you use this."}
      </Notice>
      {outdated === undefined && isEdited && (
        <Notice tone="warning">
          You've edited this since you asked. Using this replaces those edits.
        </Notice>
      )}
      {children}
      <div className="flex flex-wrap gap-2">
        {outdated === undefined && (
          <Button variant="ai" onClick={onApply}>
            Use this text
          </Button>
        )}
        <Button onClick={onDiscard}>
          {outdated === undefined ? "Keep mine" : "Ask again"}
        </Button>
      </div>
    </div>
  );
}

interface VersionsProps {
  name: string;
  now: readonly string[];
  suggested: readonly string[];
  // each line as a point in a list
  isList: boolean;
  // on a line of the suggested version
  notes?: (line: number) => string[];
  children?: ReactNode;
}

// one thing as it is and as it would be, side by side where there's room
export function Versions({
  name,
  now,
  suggested,
  isList,
  notes = () => [],
  children,
}: VersionsProps) {
  return (
    <li className="flex flex-col gap-2 rounded-md border border-stone-200 bg-white p-3">
      <p className="font-medium">{name}</p>
      <div className="flex flex-col gap-3 md:flex-row md:gap-6">
        <Version label="Now" lines={now} known={suggested} isList={isList} />
        <Version
          label="Suggested"
          lines={suggested}
          known={now}
          isList={isList}
          notes={notes}
        />
      </div>
      {children}
    </li>
  );
}

interface VersionProps {
  label: string;
  lines: readonly string[];
  // a point in a list that isn't among these is marked
  known: readonly string[];
  isList: boolean;
  notes?: (line: number) => string[];
}

export function Version({
  label,
  lines,
  known,
  isList,
  notes = () => [],
}: VersionProps) {
  const id = useId();
  const noteList = (line: number) => (
    <NoteList
      id={`${id}-${String(line)}`}
      notes={notes(line).map((text) => ({ tone: "check", text }))}
    />
  );
  return (
    <div className="min-w-0 flex-1">
      <p className="text-xs font-medium text-stone-500">{label}</p>
      {lines.length === 0 ? (
        <p className="mt-1 text-sm text-stone-500">Nothing</p>
      ) : isList ? (
        <ul
          aria-label={label}
          className="mt-1 list-disc space-y-1 pl-5 text-sm"
        >
          {lines.map((line, index) => (
            <li key={`${String(index)} ${line}`}>
              <span
                className={
                  known.includes(line) ? "" : "rounded-sm bg-accent-100"
                }
              >
                {line}
              </span>
              {noteList(index)}
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mt-1 text-sm">{lines.join(", ")}</p>
          {noteList(0)}
        </>
      )}
    </div>
  );
}
