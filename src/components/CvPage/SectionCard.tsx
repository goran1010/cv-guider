import { useId } from "react";
import {
  cvLabels,
  type BulletDraftSection,
  type CvDraft,
  type DraftSection,
  type Profile,
} from "../../core/index.ts";
import { MoveButtons } from "../fields/MoveButtons.tsx";
import { TextField } from "../fields/TextField.tsx";
import {
  emptyAsAbsent,
  moveItem,
  withOptional,
  type Update,
} from "../../utils/update.ts";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import { IconTile } from "../sharedComponents/IconTile.tsx";
import type { IssuePath } from "../../customHooks/useWorkspace.ts";
import { SECTION_ICONS } from "../ProfilePage/utils/sectionIcons.ts";
import { AskAi } from "./AskAi.tsx";
import { sectionId, sectionTitle } from "./utils/cvParts.ts";
import { PROFILE_SECTION_NAMES } from "./utils/profileSectionNames.ts";
import { ProfileLink } from "./ProfileLink.tsx";
import {
  BulletSectionEditor,
  LanguagesSectionEditor,
  SkillsSectionEditor,
} from "./SectionEditors.tsx";
import { isRevisable } from "./utils/sectionEntries.ts";

function narrowed<Section extends DraftSection>(
  update: Update<DraftSection>,
  is: (section: DraftSection) => section is Section,
): Update<Section> {
  return (recipe) => {
    update((current) => (is(current) ? recipe(current) : current));
  };
}

const isSkills = (
  section: DraftSection,
): section is Extract<DraftSection, { kind: "skills" }> =>
  section.kind === "skills";

const isLanguages = (
  section: DraftSection,
): section is Extract<DraftSection, { kind: "languages" }> =>
  section.kind === "languages";

const isBullets = (section: DraftSection): section is BulletDraftSection =>
  !isSkills(section) && !isLanguages(section);

interface SectionCardProps {
  draft: CvDraft;
  index: number;
  updateDraft: Update<CvDraft>;
  profile: Profile;
  path: IssuePath;
}

export function SectionCard({
  draft,
  index,
  updateDraft,
  profile,
  path,
}: SectionCardProps) {
  const headingId = useId();
  const section = draft.sections[index];
  if (section === undefined) return null;

  const { language } = draft.preferences;
  const defaultTitle = cvLabels(language).sections[section.kind];
  const title = sectionTitle(section, draft);
  const others = draft.sections.filter((_, at) => at !== index);
  const update: Update<DraftSection> = (recipe) => {
    updateDraft((current) => ({
      ...current,
      sections: current.sections.map((entry, at) =>
        at === index ? recipe(entry) : entry,
      ),
    }));
  };
  const shared = { others, profile, language, path };

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg border border-stone-200 bg-stone-50/50"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <IconTile icon={SECTION_ICONS[section.kind]} />
          <div>
            <h3 id={headingId} className="font-semibold">
              {title}
            </h3>
            <p className="text-xs text-stone-500">
              From{" "}
              <ProfileLink section={section.kind}>
                {PROFILE_SECTION_NAMES[section.kind]} in your info
              </ProfileLink>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {isRevisable(section, profile) && (
            <AskAi part={sectionId(draft.sections, index)} title={title} />
          )}
          <MoveButtons
            name={`section ${title}`}
            index={index}
            count={draft.sections.length}
            onMove={(to) => {
              updateDraft((current) => ({
                ...current,
                sections: moveItem(current.sections, index, to),
              }));
            }}
          />
          <ConfirmButton
            variant="quiet"
            aria-label={`Remove section ${title}`}
            question={`Remove the section "${title}"?`}
            note="What you wrote in it for this CV goes with it. Your info stays as it is."
            confirmLabel="Yes, remove it"
            onConfirm={() => {
              updateDraft((current) => ({
                ...current,
                sections: current.sections.filter((_, at) => at !== index),
              }));
            }}
          >
            Remove
          </ConfirmButton>
        </div>
      </header>
      <div className="flex flex-col gap-4 px-4 py-4">
        <TextField
          label="Title on the CV"
          path={[...path, "title"]}
          value={section.title}
          placeholder={defaultTitle}
          className="max-w-80"
          onChange={(value) => {
            update((current) =>
              withOptional(current, "title", emptyAsAbsent(value)),
            );
          }}
        />
        {section.kind === "skills" ? (
          <SkillsSectionEditor
            section={section}
            update={narrowed(update, isSkills)}
            {...shared}
          />
        ) : section.kind === "languages" ? (
          <LanguagesSectionEditor
            section={section}
            update={narrowed(update, isLanguages)}
            {...shared}
          />
        ) : (
          <BulletSectionEditor
            section={section}
            update={narrowed(update, isBullets)}
            {...shared}
          />
        )}
      </div>
    </section>
  );
}
