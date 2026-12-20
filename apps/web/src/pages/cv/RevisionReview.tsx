import {
  profileItemNames,
  type DraftSection,
  type Profile,
  type ReviseSectionResult,
} from "@cv-guider/core";
import { useId } from "react";
import { NoteList } from "../../fields/NoteList.tsx";
import { Button } from "../../ui/Button.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { PROFILE_SECTION_NAMES } from "./profile-section-names.ts";
import { ProfileLink } from "./ProfileLink.tsx";
import {
  hasSameEntries,
  idsOf,
  linesIn,
  profileFacts,
  sameTexts,
  sectionEntries,
  type SectionEntry,
} from "./section-entries.ts";

const LIST = new Intl.ListFormat("en");

export interface Revision {
  // the section the AI was given
  before: DraftSection;
  result: Pick<ReviseSectionResult, "section" | "notFollowed" | "warnings">;
}

interface VersionProps {
  label: string;
  lines: readonly string[];
  // to point out what's only in this version
  other: readonly string[];
  isList: boolean;
  notes?: (line: number) => string[];
}

function Version({
  label,
  lines,
  other,
  isList,
  notes = () => [],
}: VersionProps) {
  const id = useId();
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
                  other.includes(line) ? "" : "rounded-sm bg-accent-100"
                }
              >
                {line}
              </span>
              <NoteList
                id={`${id}-${String(index)}`}
                notes={notes(index).map((text) => ({ tone: "check", text }))}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm">{lines.join(", ")}</p>
      )}
    </div>
  );
}

interface RevisionReviewProps {
  revision: Revision;
  // the section as it is at this moment
  current: DraftSection;
  title: string;
  profile: Profile;
  onApply: () => void;
  onDiscard: () => void;
}

export function RevisionReview({
  revision: { before, result },
  current,
  title,
  profile,
  onApply,
  onDiscard,
}: RevisionReviewProps) {
  const { section, notFollowed, warnings } = result;
  const names = profileItemNames(profile);
  const named = (ids: readonly string[]) =>
    LIST.format(
      ids.map((id) => {
        const name = names.get(id)?.trim() ?? "";
        return name === "" ? "Untitled" : name;
      }),
    );
  const now = sectionEntries(current);
  const revised = sectionEntries(section);
  const isChanged = ({ id, lines }: SectionEntry) =>
    !sameTexts(lines, linesIn(now, id));
  const unchanged = idsOf(revised.filter((entry) => !isChanged(entry)));
  const kept = new Set(idsOf(revised));
  const leftOut = idsOf(now).filter((id) => !kept.has(id));
  const isReordered = !sameTexts(
    idsOf(now).filter((id) => kept.has(id)),
    idsOf(revised),
  );
  // entries that came or went would be lost or doubled
  const stillFits = sameTexts(
    idsOf(sectionEntries(before)).toSorted(),
    idsOf(now).toSorted(),
  );

  return (
    <div
      role="group"
      aria-label={`Suggested change to ${title}`}
      className="flex flex-col gap-3"
    >
      {notFollowed !== undefined && (
        <Notice tone="warning">
          <p>{notFollowed}</p>
          <p className="mt-1">
            If a fact is missing, add it to{" "}
            <ProfileLink kind={section.kind}>
              {PROFILE_SECTION_NAMES[section.kind]} in your profile
            </ProfileLink>
            .
          </p>
        </Notice>
      )}
      <Notice>
        {stillFits
          ? "Nothing changes on your CV until you apply this."
          : "This section has other entries than when you asked, so this no longer fits. Discard it and ask again."}
      </Notice>
      {stillFits && !hasSameEntries(before, current) && (
        <Notice tone="warning">
          You've edited this section since you asked. Applying this replaces
          those edits.
        </Notice>
      )}
      <ol className="flex flex-col gap-3">
        {revised.map((entry, entryIndex) => {
          if (!isChanged(entry)) return null;
          const { id, lines } = entry;
          const facts = profileFacts(profile, section.kind, id);
          const linesNow = linesIn(now, id);
          const isList = section.kind !== "skills";
          return (
            <li
              key={id}
              className="flex flex-col gap-2 rounded-md border border-stone-200 bg-white p-3"
            >
              <p className="font-medium">{named([id])}</p>
              <div className="flex flex-col gap-3 md:flex-row md:gap-6">
                <Version
                  label="Now"
                  lines={linesNow}
                  other={lines}
                  isList={isList}
                />
                <Version
                  label="Suggested"
                  lines={lines}
                  other={linesNow}
                  isList={isList}
                  notes={(line) =>
                    warnings
                      .filter(
                        ({ path: [, item, , bullet] }) =>
                          item === entryIndex && bullet === line,
                      )
                      .map(({ message }) => message)
                  }
                />
              </div>
              {facts.length > 0 && (
                <details className="text-sm text-stone-600">
                  <summary>What your profile says</summary>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {facts.map((fact) => (
                      <li key={fact}>{fact}</li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ol>
      <div className="space-y-1 text-sm text-stone-600">
        {leftOut.length > 0 && <p>Left out: {named(leftOut)}</p>}
        {isReordered && <p>New order: {named(idsOf(revised))}</p>}
        {unchanged.length > 0 && <p>Same wording: {named(unchanged)}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {stillFits && (
          <Button variant="primary" onClick={onApply}>
            Apply
          </Button>
        )}
        <Button onClick={onDiscard}>Discard</Button>
      </div>
    </div>
  );
}
