import {
  decideOnChange,
  profileChanges,
  profileItemNames,
  type CvDraft,
  type Profile,
  type ProfileChange,
} from "@cv-guider/core";
import { useId, useRef, useState, type ReactNode } from "react";
import type { Update } from "../../fields/update.ts";
import { Button } from "../../ui/Button.tsx";
import { PROFILE_SECTION_NAMES } from "./profile-section-names.ts";
import { ProfileLink } from "./ProfileLink.tsx";
import { Version } from "./SuggestedChange.tsx";

const LIST = new Intl.ListFormat("en");

type Decision = Parameters<typeof decideOnChange>[2];

interface ProfileChangesProps {
  draft: CvDraft;
  updateDraft: Update<CvDraft>;
  profile: Profile;
}

// what has changed in the profile since this CV got its own texts and its own choice of
// entries
export function ProfileChanges({
  draft,
  updateDraft,
  profile,
}: ProfileChangesProps) {
  const headingId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [hasDecided, setHasDecided] = useState(false);
  const changes = profileChanges(draft, profile);
  const names = profileItemNames(profile);
  const nameOf = (id: string) => {
    const name = names.get(id)?.trim() ?? "";
    return name === "" ? "Untitled" : name;
  };

  function decide(decided: readonly ProfileChange[], decision: Decision) {
    updateDraft((current) =>
      decided.reduce(
        (next, change) => decideOnChange(next, change, decision, profile),
        current,
      ),
    );
    setHasDecided(true);
    // the button that had the focus is gone
    boxRef.current?.focus();
  }

  if (changes.length === 0 && !hasDecided) return null;
  return (
    <div
      ref={boxRef}
      role="group"
      aria-labelledby={headingId}
      tabIndex={-1}
      className="rounded-lg border border-sky-200 bg-sky-50 p-4"
    >
      <h3 id={headingId} className="font-semibold">
        New in your profile
      </h3>
      {changes.length === 0 ? (
        <p role="status" className="mt-1 text-sm text-stone-700">
          That's everything. When your profile changes again, it shows here.
        </p>
      ) : (
        <>
          <p className="mt-1 max-w-[75ch] text-sm text-stone-700">
            Your profile has changed since you wrote or arranged this CV. What
            you did here stays as it is until you decide.
            {changes.some(({ type }) => type === "other-text") &&
              " You can also reword an entry below first, by hand or with AI."}
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {changes.map((change) => (
              <Change
                key={change.id}
                change={change}
                name={nameOf(change.id)}
                onDecide={(decision) => {
                  decide([change], decision);
                }}
              />
            ))}
          </ul>
          {changes.length > 1 && (
            <Button
              className="mt-3"
              onClick={() => {
                decide(changes, "leave");
              }}
            >
              Leave this CV as it is
            </Button>
          )}
        </>
      )}
    </div>
  );
}

interface ChangeProps {
  change: ProfileChange;
  name: string;
  onDecide: (decision: Decision) => void;
}

function Change({ change, name, onDecide }: ChangeProps) {
  const section = (
    <ProfileLink section={change.kind} itemId={change.id}>
      {PROFILE_SECTION_NAMES[change.kind]}
    </ProfileLink>
  );
  const choices = (take: string, leave: string) => (
    <div className="flex flex-wrap gap-2">
      <Button
        aria-label={`${take}: ${name}`}
        onClick={() => {
          onDecide("take");
        }}
      >
        {take}
      </Button>
      <Button
        variant="quiet"
        aria-label={`${leave}: ${name}`}
        onClick={() => {
          onDecide("leave");
        }}
      >
        {leave}
      </Button>
    </div>
  );

  switch (change.type) {
    case "new-item":
      return (
        <Item name={name} what={<>New in {section}</>}>
          {choices("Add to this CV", "Leave it out")}
        </Item>
      );
    case "new-skills":
      return (
        <Item
          name={name}
          what={
            <>
              New in {section}: {LIST.format(change.skills)}
            </>
          }
        >
          {choices("Add to this CV", "Leave out")}
        </Item>
      );
    case "other-text": {
      const { onCv, said, says } = change;
      const gone = said.filter((line) => !says.includes(line));
      return (
        <Item name={name} what={<>Changed in {section}</>}>
          <div className="flex flex-col gap-3 md:flex-row md:gap-6">
            <Version label="On this CV" lines={onCv} known={onCv} isList />
            <Version label="In your profile" lines={says} known={said} isList />
          </div>
          {gone.length > 0 && (
            <div className="text-sm text-stone-600">
              <p>No longer in your profile:</p>
              <ul className="list-disc pl-5">
                {gone.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          )}
          {choices("Use the profile's text", "Keep this CV's text")}
        </Item>
      );
    }
  }
}

function Item({
  name,
  what,
  children,
}: {
  name: string;
  what: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-md border border-stone-200 bg-white p-3">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-medium">{name}</span>
        <span className="text-sm text-stone-600">{what}</span>
      </p>
      {children}
    </li>
  );
}
