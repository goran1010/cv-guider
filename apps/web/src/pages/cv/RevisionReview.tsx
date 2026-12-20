import {
  profileItemNames,
  type DraftSection,
  type Profile,
  type ReviseSectionResult,
} from "@cv-guider/core";
import type { Suggested } from "./ChangeWithAi.tsx";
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
import { SuggestedChange, Versions } from "./SuggestedChange.tsx";

const LIST = new Intl.ListFormat("en");

interface RevisionReviewProps {
  suggested: Suggested<DraftSection, ReviseSectionResult>;
  // the section as it is at this moment
  current: DraftSection;
  title: string;
  profile: Profile;
  onApply: () => void;
  onDiscard: () => void;
}

export function RevisionReview({
  suggested: { before, result },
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
    <SuggestedChange
      title={title}
      notFollowed={notFollowed}
      factsLink={
        <ProfileLink section={section.kind}>
          {PROFILE_SECTION_NAMES[section.kind]} in your profile
        </ProfileLink>
      }
      outdated={
        stillFits
          ? undefined
          : "This section has other entries than when you asked, so this no longer fits. Discard it and ask again."
      }
      isEdited={!hasSameEntries(before, current)}
      onApply={onApply}
      onDiscard={onDiscard}
    >
      <ol className="flex flex-col gap-3">
        {revised.map((entry, entryIndex) => {
          if (!isChanged(entry)) return null;
          const { id, lines } = entry;
          const facts = profileFacts(profile, section.kind, id);
          return (
            <Versions
              key={id}
              name={named([id])}
              now={linesIn(now, id)}
              suggested={lines}
              isList={section.kind !== "skills"}
              notes={(line) =>
                warnings
                  .filter(
                    ({ path: [, item, , bullet] }) =>
                      item === entryIndex && bullet === line,
                  )
                  .map(({ message }) => message)
              }
            >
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
            </Versions>
          );
        })}
      </ol>
      <div className="space-y-1 text-sm text-stone-600">
        {leftOut.length > 0 && <p>Left out: {named(leftOut)}</p>}
        {isReordered && <p>New order: {named(idsOf(revised))}</p>}
        {unchanged.length > 0 && <p>Same wording: {named(unchanged)}</p>}
      </div>
    </SuggestedChange>
  );
}
