import {
  cvLabels,
  formatPeriod,
  normalizeSkill,
  profileEntries,
  sectionItemIds,
  startingBullets,
  type BulletDraftSection,
  type CvLanguage,
  type DraftSection,
  type DraftSectionKind,
  type Profile,
} from "@cv-guider/core";
import { useFieldNotes } from "../../fields/notes.ts";
import { StringListField } from "../../fields/StringListField.tsx";
import type { Update } from "../../fields/update.ts";
import type { IssuePath } from "../../workspace/hooks.ts";
import { PickList, type PickOption } from "./PickList.tsx";
import { ProfileLink } from "./ProfileLink.tsx";
import { sameTexts } from "./section-entries.ts";

type SkillsSection = Extract<DraftSection, { kind: "skills" }>;
type LanguagesSection = Extract<DraftSection, { kind: "languages" }>;

interface SectionEditorProps<Section extends DraftSection> {
  section: Section;
  update: Update<Section>;
  // the draft's other sections, whose items this one can't take
  others: readonly DraftSection[];
  profile: Profile;
  language: CvLanguage;
  path: IssuePath;
}

function usedElsewhere(
  others: readonly DraftSection[],
  kind: DraftSectionKind,
): Set<string> {
  return new Set(
    others.filter((other) => other.kind === kind).flatMap(sectionItemIds),
  );
}

function EmptyText({ kind, any }: { kind: DraftSectionKind; any: boolean }) {
  if (any) {
    return "Everything of this kind is in another section of this CV.";
  }
  return (
    <>
      Your profile has nothing for this section yet.{" "}
      <ProfileLink section={kind}>Add it to your profile</ProfileLink>.
    </>
  );
}

// what an entry says about itself, such as its name and dates, is only in the profile
function FactsLink({
  kind,
  itemId,
  name,
}: {
  kind: DraftSectionKind;
  itemId: string;
  name: string;
}) {
  return (
    <p className="text-xs text-stone-500">
      <ProfileLink section={kind} itemId={itemId}>
        Edit {name.trim() || "it"} in your profile
      </ProfileLink>
    </p>
  );
}

function plural(count: number, one: string, many: string): string {
  return `${String(count)} ${count === 1 ? one : many}`;
}

export function BulletSectionEditor({
  section,
  update,
  others,
  profile,
  language,
  path,
}: SectionEditorProps<BulletDraftSection>) {
  const { kind } = section;
  const notes = useFieldNotes();
  const used = usedElsewhere(others, kind);
  const entries = profileEntries(profile, kind);
  const present = cvLabels(language).present;
  const options: PickOption[] = entries
    .filter(({ id }) => !used.has(id))
    .map((entry) => ({
      id: entry.id,
      label:
        [entry.title, entry.subtitle]
          .filter((part) => part !== undefined && part.trim() !== "")
          .join(", ") || "Untitled",
      detail: formatPeriod(entry.startDate, entry.endDate, {
        language,
        present,
      }),
    }));

  return (
    <PickList
      entries={section.items}
      update={(recipe) => {
        update((current) => ({ ...current, items: recipe(current.items) }));
      }}
      options={options}
      pick={(id) => ({
        profileItemId: id,
        bullets: startingBullets(profile, kind, id),
      })}
      edited={({ profileItemId, bullets }) =>
        !sameTexts(bullets, startingBullets(profile, kind, profileItemId))
      }
      summary={({ bullets }) =>
        bullets.length > 0
          ? plural(bullets.length, "bullet", "bullets")
          : undefined
      }
      checks={(entry) =>
        notes.checksUnder([...path, "items", section.items.indexOf(entry)])
      }
      emptyText={<EmptyText kind={kind} any={entries.length > 0} />}
    >
      {(entry, updateEntry) => {
        const index = section.items.indexOf(entry);
        const item = entries.find(({ id }) => id === entry.profileItemId);
        return (
          <>
            <StringListField
              label="Bullets"
              itemLabel="Bullet"
              addLabel="Add a bullet"
              hint="They start as your profile's highlights. Rewording them here changes only this CV."
              path={[...path, "items", index, "bullets"]}
              items={entry.bullets}
              update={(recipe) => {
                updateEntry((current) => ({
                  ...current,
                  bullets: recipe(current.bullets),
                }));
              }}
            />
            {item && (
              <FactsLink kind={kind} itemId={item.id} name={item.title} />
            )}
          </>
        );
      }}
    </PickList>
  );
}

export function SkillsSectionEditor({
  section,
  update,
  others,
  profile,
}: SectionEditorProps<SkillsSection>) {
  const used = usedElsewhere(others, "skills");
  const groupOf = (id: string) =>
    profile.skills.find((group) => group.id === id);
  const shown = (items: readonly string[]) =>
    new Set(items.map(normalizeSkill));

  return (
    <PickList
      entries={section.groups}
      update={(recipe) => {
        update((current) => ({ ...current, groups: recipe(current.groups) }));
      }}
      options={profile.skills
        .filter(({ id }) => !used.has(id))
        .map(({ id, group, items }) => ({
          id,
          label: group.trim() || "Untitled group",
          detail: plural(items.length, "skill", "skills"),
        }))}
      pick={(id) => ({ profileItemId: id, items: groupOf(id)?.items ?? [] })}
      edited={({ profileItemId, items }) => {
        const all = groupOf(profileItemId)?.items ?? [];
        const picked = shown(items);
        return !all.every((skill) => picked.has(normalizeSkill(skill)));
      }}
      summary={({ profileItemId, items }) => {
        const all = groupOf(profileItemId)?.items ?? [];
        const picked = shown(items);
        const count = all.filter((skill) =>
          picked.has(normalizeSkill(skill)),
        ).length;
        return `${String(count)} of ${String(all.length)} shown`;
      }}
      emptyText={<EmptyText kind="skills" any={profile.skills.length > 0} />}
    >
      {(entry, updateEntry) => {
        const group = groupOf(entry.profileItemId);
        const all = group?.items ?? [];
        const picked = shown(entry.items);
        return (
          <>
            <fieldset>
              <legend className="text-sm font-medium text-stone-800">
                Skills to show
              </legend>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                {all.map((skill) => (
                  <li key={skill}>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 accent-accent-700"
                        checked={picked.has(normalizeSkill(skill))}
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          updateEntry((current) => {
                            const next = shown(current.items);
                            if (checked) next.add(normalizeSkill(skill));
                            else next.delete(normalizeSkill(skill));
                            // the profile's order and spelling
                            return {
                              ...current,
                              items: all.filter((name) =>
                                next.has(normalizeSkill(name)),
                              ),
                            };
                          });
                        }}
                      />
                      {skill}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            {group && (
              <FactsLink kind="skills" itemId={group.id} name={group.group} />
            )}
          </>
        );
      }}
    </PickList>
  );
}

export function LanguagesSectionEditor({
  section,
  update,
  others,
  profile,
}: SectionEditorProps<LanguagesSection>) {
  const used = usedElsewhere(others, "languages");

  return (
    <PickList
      entries={section.items}
      update={(recipe) => {
        update((current) => ({ ...current, items: recipe(current.items) }));
      }}
      options={profile.languages
        .filter(({ id }) => !used.has(id))
        .map(({ id, language, level }) => ({
          id,
          label: language.trim() || "Untitled",
          detail: level,
        }))}
      pick={(id) => ({ profileItemId: id })}
      emptyText={
        <EmptyText kind="languages" any={profile.languages.length > 0} />
      }
    />
  );
}
