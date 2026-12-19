import {
  USUAL_SECTION_ORDER,
  cvLabels,
  isPhoto,
  mergeCv,
  newSection,
  type CvDraft,
  type DraftSection,
  type Profile,
} from "@cv-guider/core";
import { useId } from "react";
import { Link, useParams } from "react-router";
import { TextAreaField } from "../../fields/TextAreaField.tsx";
import { FieldNotesContext } from "../../fields/notes.ts";
import { TextField } from "../../fields/TextField.tsx";
import {
  emptyAsAbsent,
  withOptional,
  type Update,
} from "../../fields/update.ts";
import { Button, ButtonLink } from "../../ui/Button.tsx";
import { PageHeading } from "../../ui/PageHeading.tsx";
import {
  useUpdateDraft,
  useWorkspace,
  type IssuePath,
} from "../../workspace/hooks.ts";
import { ApproachPanel } from "./ApproachPanel.tsx";
import { CvPreview } from "./CvPreview.tsx";
import { draftNotes } from "./draft-notes.ts";
import { PreferencesForm } from "./PreferencesForm.tsx";
import { SectionCard } from "./SectionCard.tsx";
import { WritePanel } from "./WritePanel.tsx";

// stable while sections of other kinds move around it, so open entries stay open
function sectionKey(sections: readonly DraftSection[], index: number): string {
  const kind = sections[index]?.kind ?? "";
  const nth = sections
    .slice(0, index)
    .filter((section) => section.kind === kind).length;
  return `${kind}-${String(nth)}`;
}

interface DraftPartProps {
  draft: CvDraft;
  updateDraft: Update<CvDraft>;
  profile: Profile;
  path: IssuePath;
}

function DraftDetails({ draft, updateDraft, profile, path }: DraftPartProps) {
  const profileHeadline = profile.basics.headline;
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-stone-200 bg-white p-4">
      <TextField
        label="Name"
        required
        hint="For telling your CVs apart. It isn't printed."
        path={[...path, "name"]}
        value={draft.name}
        className="max-w-96"
        onChange={(name) => {
          updateDraft((current) => ({ ...current, name }));
        }}
      />
      <TextField
        label="Headline"
        hint={
          profileHeadline === undefined
            ? "A short line under your name, such as the role you're after."
            : "Leave empty to use the headline from your profile."
        }
        placeholder={profileHeadline}
        path={[...path, "headline"]}
        value={draft.headline}
        onChange={(headline) => {
          updateDraft((current) =>
            withOptional(current, "headline", emptyAsAbsent(headline)),
          );
        }}
      />
      <TextAreaField
        label="Summary"
        hint="Two or three sentences in your own voice: who you are, how you got here and what you'd bring."
        rows={4}
        path={[...path, "summary"]}
        value={draft.summary}
        onChange={(summary) => {
          updateDraft((current) =>
            withOptional(current, "summary", emptyAsAbsent(summary)),
          );
        }}
      />
      {isPhoto(profile.basics.photo) && (
        <div className="flex flex-col gap-1">
          <label className="flex items-center gap-2 text-sm font-medium text-stone-800">
            <input
              type="checkbox"
              className="size-4 accent-accent-700"
              checked={draft.hidePhoto !== true}
              onChange={(event) => {
                const show = event.currentTarget.checked;
                updateDraft((current) =>
                  withOptional(current, "hidePhoto", show ? undefined : true),
                );
              }}
            />
            Show my photo
          </label>
          <p className="text-xs text-stone-500">
            Leave it off where CVs usually have no photo, such as the US and the
            UK.
          </p>
        </div>
      )}
    </div>
  );
}

function AddSection({ draft, updateDraft, profile }: DraftPartProps) {
  const headingId = useId();
  const labels = cvLabels(draft.preferences.language);
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="rounded-lg border border-dashed border-stone-300 p-4"
    >
      <h3 id={headingId} className="text-sm font-medium text-stone-800">
        Add a section
      </h3>
      <p className="mt-1 text-xs text-stone-500">
        It starts with everything of its kind that the other sections don't
        show. Add a kind twice to split it, such as paid and open-source work.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {USUAL_SECTION_ORDER.map((kind) => (
          <Button
            key={kind}
            onClick={() => {
              updateDraft((current) => ({
                ...current,
                sections: [
                  ...current.sections,
                  newSection(profile, kind, current.sections),
                ],
              }));
            }}
          >
            {labels.sections[kind]}
          </Button>
        ))}
      </div>
    </div>
  );
}

function CvNotFound() {
  return (
    <>
      <PageHeading title="CV not found">
        There's no CV at this address. It may have been deleted, or saved in
        another browser.
      </PageHeading>
      <ButtonLink to="/cvs">All CVs</ButtonLink>
    </>
  );
}

export function CvPage() {
  const { draftId = "" } = useParams();
  const { drafts } = useWorkspace();
  const index = drafts.findIndex(({ id }) => id === draftId);
  const draft = drafts[index];
  if (draft === undefined) return <CvNotFound />;
  // the key makes a move from one CV to another start afresh, AI runs included
  return <CvEditor key={draftId} draft={draft} index={index} />;
}

function CvEditor({ draft, index }: { draft: CvDraft; index: number }) {
  const { profile } = useWorkspace();
  const updateDraft = useUpdateDraft(draft.id);
  const path = ["drafts", index];
  const parts = { draft, updateDraft, profile, path };
  const notes = draftNotes(draft, profile, path);

  return (
    <FieldNotesContext value={notes}>
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-sm">
            <Link to="/cvs" className="text-accent-800 hover:underline">
              ← All CVs
            </Link>
          </p>
          <PageHeading title={draft.name.trim() || "Untitled CV"}>
            Choose what goes in and reword it for the roles you're after. Names,
            dates and other facts come from your profile. Everything saves as
            you type.
          </PageHeading>
          <div className="flex flex-col gap-6">
            <DraftDetails {...parts} />
            <PreferencesForm
              preferences={draft.preferences}
              updateDraft={updateDraft}
              path={[...path, "preferences"]}
            />
            <ApproachPanel
              draft={draft}
              draftIndex={index}
              updateDraft={updateDraft}
            />
            <WritePanel draft={draft} draftIndex={index} />
            <section
              aria-labelledby="cv-sections"
              className="flex flex-col gap-4"
            >
              <h2 id="cv-sections" className="text-lg font-semibold">
                Sections
              </h2>
              {draft.sections.length === 0 && (
                <p className="text-sm text-stone-600">
                  No sections yet. Add one below.
                </p>
              )}
              <ol className="flex flex-col gap-4">
                {draft.sections.map((_, sectionIndex) => (
                  <li key={sectionKey(draft.sections, sectionIndex)}>
                    <SectionCard
                      draft={draft}
                      draftIndex={index}
                      index={sectionIndex}
                      updateDraft={updateDraft}
                      profile={profile}
                      path={[...path, "sections", sectionIndex]}
                    />
                  </li>
                ))}
              </ol>
              <AddSection {...parts} />
            </section>
          </div>
        </div>
        <CvPreview
          cv={mergeCv(draft, profile)}
          length={draft.preferences.length}
          checks={notes.checksUnder(path)}
        />
      </div>
    </FieldNotesContext>
  );
}
