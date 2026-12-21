import { useId, useState, type ReactNode } from "react";
import {
  emptyProfile,
  itemsInProfile,
  newWorkspace,
  skillsToAdd,
  takeIn,
  type BasicsText,
  type ImportedCv,
  type Profile,
} from "../../core/index.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { Section } from "../sharedComponents/Section.tsx";
import {
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { isExample } from "../examples/utils/ownData.ts";
import { SECTION_ICONS } from "../ProfilePage/utils/sectionIcons.ts";
import { PROFILE_SECTIONS } from "../ProfilePage/utils/sections.tsx";
import type { Added } from "./AddedToInfo.tsx";
import { foundEntries, type FoundEntry } from "./utils/foundEntries.ts";

const BASICS: readonly { key: BasicsText; label: string }[] = [
  { key: "name", label: "Full name" },
  { key: "headline", label: "Headline" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "location", label: "Location" },
];

const LIST = new Intl.ListFormat("en");

interface TickProps {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  // what to know before ticking it
  note?: string | undefined;
  children?: ReactNode;
}

function Tick({ label, isOn, onChange, note, children }: TickProps) {
  const noteId = useId();
  return (
    <li className="rounded-md border border-stone-200 px-3 py-2.5 has-checked:border-accent-600/40 has-checked:bg-accent-50/40">
      <label className="flex items-start gap-2.5">
        <input
          type="checkbox"
          className="mt-1 size-4 shrink-0 accent-accent-700"
          checked={isOn}
          aria-describedby={note === undefined ? undefined : noteId}
          onChange={(event) => {
            onChange(event.currentTarget.checked);
          }}
        />
        <span className="min-w-0 break-words text-stone-900">{label}</span>
      </label>
      {(note !== undefined || children !== undefined) && (
        <div className="mt-1 space-y-1.5 pl-6.5 text-sm break-words">
          {children}
          {note !== undefined && (
            <p id={noteId} className="text-amber-900">
              {note}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

interface GroupProps {
  id: keyof Profile;
  children: ReactNode;
}

function Group({ id, children }: GroupProps) {
  const headingId = useId();
  const Icon = SECTION_ICONS[id];
  const label = PROFILE_SECTIONS.find((section) => section.id === id)?.label;
  return (
    <section aria-labelledby={headingId} className="pt-2">
      <h3
        id={headingId}
        className="mb-2 flex items-center gap-2 font-medium text-stone-900"
      >
        <Icon className="size-4 shrink-0 text-accent-800" />
        {label}
      </h3>
      {children}
    </section>
  );
}

interface EntryTextProps {
  entry: FoundEntry;
}

function EntryText({ entry }: EntryTextProps) {
  const { facts, text, points } = entry;
  return (
    <>
      {facts.length > 0 && (
        <p className="text-stone-600">{facts.join(" · ")}</p>
      )}
      {text !== "" && <p className="whitespace-pre-line">{text}</p>}
      {points.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5">
          {points.map((point, index) => (
            <li key={`${String(index)} ${point}`}>{point}</li>
          ))}
        </ul>
      )}
    </>
  );
}

// what to know before ticking an entry
function entryNote(entry: FoundEntry, isKnown: boolean): string | undefined {
  if (isKnown) {
    return "You have one with this name already. Ticked, it's added as another.";
  }
  if (entry.missing.length > 0) {
    return `Your CV doesn't say the ${LIST.format(entry.missing)}. You can fill that in afterwards.`;
  }
  return undefined;
}

interface LookItOverProps {
  found: ImportedCv;
  onAdded: (added: Added[]) => void;
  onBack: () => void;
}

function LookItOver({ found, onAdded, onBack }: LookItOverProps) {
  const store = useWorkspaceStore();
  const workspace = useWorkspace();
  const { leftOver, notInText } = found;
  const replacesExample = isExample(workspace);
  const profile = replacesExample ? emptyProfile() : workspace.profile;

  const known = itemsInProfile(profile, found.profile);
  const skills = skillsToAdd(profile, found.profile);
  const knownSkills = found.profile.skills.flatMap(({ id, items }) => {
    const added = skills.find((group) => group.id === id)?.items ?? [];
    return items.filter((skill) => !added.includes(skill));
  });
  const groups = foundEntries({ ...found.profile, skills });
  const basics = BASICS.map(({ key, label }) => ({
    key,
    label,
    value: found.profile.basics[key] ?? "",
    current: profile.basics[key] ?? "",
  })).filter(({ value, current }) => value !== "" && value !== current);
  const links = found.profile.basics.links.filter(
    ({ url }) => !profile.basics.links.some((link) => link.url === url),
  );
  const about = profile.notes.includes(found.profile.notes)
    ? ""
    : found.profile.notes;

  // the fields of the basics, addresses, the IDs of items, and "about" and "line 2" for
  // what goes to the notes
  const [ticked, setTicked] = useState<ReadonlySet<string>>(
    () =>
      new Set([
        ...basics.filter(({ current }) => current === "").map(({ key }) => key),
        ...links.map(({ url }) => url),
        ...groups.flatMap(({ entries }) =>
          entries.map(({ id }) => id).filter((id) => !known.has(id)),
        ),
        "about",
      ]),
  );

  function setTick(key: string, isOn: boolean) {
    setTicked((current) => {
      const next = new Set(current);
      if (isOn) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });
  }

  const chosenBasics = basics.filter(({ key }) => ticked.has(key));
  const chosenLinks = links.filter(({ url }) => ticked.has(url));
  const chosenLines = leftOver.filter((_, index) =>
    ticked.has(`line ${String(index)}`),
  );
  const chosenSkills = skills
    .filter(({ id }) => ticked.has(id))
    .flatMap(({ items }) => items);
  const notes: string[] = [];
  if (about !== "" && ticked.has("about")) notes.push(about);
  if (chosenLines.length > 0) notes.push(chosenLines.join("\n"));

  const counts: Added[] = [
    { id: "basics", count: chosenBasics.length + chosenLinks.length },
  ];
  for (const { kind, entries } of groups) {
    if (kind === "skills") {
      counts.push({ id: kind, count: chosenSkills.length });
    } else {
      const chosen = entries.filter(({ id }) => ticked.has(id));
      counts.push({ id: kind, count: chosen.length });
    }
  }
  counts.push({ id: "notes", count: notes.length });
  const added = counts.filter(({ count }) => count > 0);

  function add() {
    store.update((current) => {
      const start = isExample(current) ? newWorkspace() : current;
      return {
        ...start,
        profile: takeIn(start.profile, found.profile, {
          basics: new Set(chosenBasics.map(({ key }) => key)),
          links: new Set(chosenLinks.map(({ url }) => url)),
          itemIds: ticked,
          notes,
        }),
      };
    });
    onAdded(added);
  }

  return (
    <Section title="3. Look it over">
      <p>
        This is what the AI found, in the words of your CV. Only what's ticked
        goes into your info, and you can change all of it there.
      </p>
      {replacesExample && (
        <Notice tone="warning">
          The app holds a made-up example now. Its info, CVs and advice go when
          you add yours.
        </Notice>
      )}
      {groups.length === 0 && (
        <Notice tone="warning">
          {found.profile.skills.length > 0
            ? "Everything the AI found is in your info already."
            : "The AI found no jobs, projects or anything else in this text. Go back and check that it's all there."}
        </Notice>
      )}
      {basics.length + links.length > 0 && (
        <Group id="basics">
          <ul className="space-y-2">
            {basics.map(({ key, label, value, current }) => (
              <Tick
                key={key}
                label={`${label}: ${value}`}
                note={
                  current === ""
                    ? undefined
                    : `Takes the place of what you have: ${current}`
                }
                isOn={ticked.has(key)}
                onChange={(isOn) => {
                  setTick(key, isOn);
                }}
              />
            ))}
            {links.map(({ label, url }) => (
              <Tick
                key={url}
                label={`${label}: ${url}`}
                isOn={ticked.has(url)}
                onChange={(isOn) => {
                  setTick(url, isOn);
                }}
              />
            ))}
          </ul>
        </Group>
      )}
      {groups.map(({ kind, entries }) => (
        <Group key={kind} id={kind}>
          <ul className="space-y-2">
            {entries.map((entry) => (
              <Tick
                key={entry.id}
                label={entry.title}
                note={entryNote(entry, known.has(entry.id))}
                isOn={ticked.has(entry.id)}
                onChange={(isOn) => {
                  setTick(entry.id, isOn);
                }}
              >
                <EntryText entry={entry} />
              </Tick>
            ))}
          </ul>
        </Group>
      ))}
      {knownSkills.length > 0 && (
        <p className="text-sm">
          Skills you have already: {knownSkills.join(", ")}.
        </p>
      )}
      {about !== "" && (
        <Group id="notes">
          <ul>
            <Tick
              label="What you say about yourself"
              isOn={ticked.has("about")}
              onChange={(isOn) => {
                setTick("about", isOn);
              }}
            >
              <p className="whitespace-pre-line">{about}</p>
            </Tick>
          </ul>
        </Group>
      )}
      {leftOver.length > 0 && (
        <section aria-labelledby="left-over" className="pt-2">
          <h3 id="left-over" className="font-medium text-stone-900">
            What found no place
          </h3>
          <p className="mt-1 mb-2 text-sm">
            Tick a line to keep it in your Notes, where it's background for the
            AI.
          </p>
          <ul className="space-y-2">
            {leftOver.map((line, index) => (
              <Tick
                key={`${String(index)} ${line}`}
                label={line}
                isOn={ticked.has(`line ${String(index)}`)}
                onChange={(isOn) => {
                  setTick(`line ${String(index)}`, isOn);
                }}
              />
            ))}
          </ul>
        </section>
      )}
      {notInText.length > 0 && (
        <Notice>
          Left out, since your CV doesn't say it in these words:{" "}
          {notInText.join("; ")}.
        </Notice>
      )}
      <div className="flex flex-wrap gap-2 pt-2">
        <Button variant="primary" disabled={added.length === 0} onClick={add}>
          Add what's ticked to your info
        </Button>
        <Button variant="quiet" onClick={onBack}>
          Back to the text
        </Button>
      </div>
    </Section>
  );
}

export { LookItOver };
