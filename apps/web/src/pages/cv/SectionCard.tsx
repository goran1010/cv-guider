import {
  cvLabels,
  type BulletDraftSection,
  type CvDraft,
  type DraftSection,
  type DraftSectionKind,
  type Profile,
} from "@cv-guider/core";
import { useId } from "react";
import { TextField } from "../../fields/TextField.tsx";
import {
  emptyAsAbsent,
  moveItem,
  withOptional,
  type Update,
} from "../../fields/update.ts";
import { Button } from "../../ui/Button.tsx";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";
import type { IssuePath } from "../../workspace/hooks.ts";
import { RevisePanel } from "./RevisePanel.tsx";
import { isRevisable } from "./section-entries.ts";
import {
  BulletSectionEditor,
  LanguagesSectionEditor,
  SkillsSectionEditor,
} from "./section-editors.tsx";

// the profile section each kind draws from, as the profile editor names it
const PROFILE_SECTION_NAMES: Record<DraftSectionKind, string> = {
  work: "Work",
  projects: "Projects",
  education: "Education",
  certificates: "Certificates",
  awards: "Awards",
  volunteer: "Volunteering",
  skills: "Skills",
  languages: "Languages",
};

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
  draftIndex: number;
  index: number;
  updateDraft: Update<CvDraft>;
  profile: Profile;
  path: IssuePath;
}

export function SectionCard({
  draft,
  draftIndex,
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
  const title = section.title ?? defaultTitle;
  const others = draft.sections.filter((_, at) => at !== index);
  const update: Update<DraftSection> = (recipe) => {
    updateDraft((current) => ({
      ...current,
      sections: current.sections.map((entry, at) =>
        at === index ? recipe(entry) : entry,
      ),
    }));
  };
  const moveTo = (to: number) => {
    updateDraft((current) => ({
      ...current,
      sections: moveItem(current.sections, index, to),
    }));
  };
  const shared = { others, profile, language, path };

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg border border-stone-200 bg-stone-50/50"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-3">
        <div>
          <h3 id={headingId} className="font-semibold">
            {title}
          </h3>
          <p className="text-xs text-stone-500">
            From {PROFILE_SECTION_NAMES[section.kind]} in your profile
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button
            variant="quiet"
            aria-label={`Move section ${title} up`}
            disabled={index === 0}
            onClick={() => {
              moveTo(index - 1);
            }}
          >
            ↑
          </Button>
          <Button
            variant="quiet"
            aria-label={`Move section ${title} down`}
            disabled={index === draft.sections.length - 1}
            onClick={() => {
              moveTo(index + 1);
            }}
          >
            ↓
          </Button>
          <ConfirmButton
            variant="quiet"
            question={`Remove the section "${title}"?`}
            note="What you wrote in it for this CV goes with it. Your profile stays as it is."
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
        {isRevisable(section, profile) && (
          <RevisePanel
            draft={draft}
            draftIndex={draftIndex}
            section={section}
            title={title}
            profile={profile}
            onApply={(revised) => {
              update((current) =>
                withOptional(revised, "title", current.title),
              );
            }}
          />
        )}
      </div>
    </section>
  );
}
