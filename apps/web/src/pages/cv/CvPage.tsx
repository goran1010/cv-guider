import {
  USUAL_SECTION_ORDER,
  cvLabels,
  mergeCv,
  newSection,
  type CvDraft,
  type DraftSection,
  type Profile,
} from "@cv-guider/core";
import { useId } from "react";
import { Link, useParams } from "react-router";
import { FieldNotesContext } from "../../fields/notes.ts";
import type { Update } from "../../fields/update.ts";
import { Button, ButtonLink } from "../../ui/Button.tsx";
import { PageHeading } from "../../ui/PageHeading.tsx";
import {
  useUpdateDraft,
  useWorkspace,
  type IssuePath,
} from "../../workspace/hooks.ts";
import { CvPreview } from "./CvPreview.tsx";
import { draftNotes } from "./draft-notes.ts";
import { HeadlineAndSummary } from "./HeadlineAndSummary.tsx";
import { ProfileChanges } from "./ProfileChanges.tsx";
import { PreferencesForm } from "./PreferencesForm.tsx";
import { SectionCard } from "./SectionCard.tsx";
import { WriteWithAi } from "./WriteWithAi.tsx";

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
            Say what it's for, write it with AI or by hand, then read it through
            and download it. Everything saves as you type.
          </PageHeading>
          <div className="flex flex-col gap-6">
            <PreferencesForm
              draft={draft}
              updateDraft={updateDraft}
              path={path}
            />
            <WriteWithAi
              draft={draft}
              draftIndex={index}
              updateDraft={updateDraft}
            />
            <section
              aria-labelledby="cv-content"
              className="flex flex-col gap-4"
            >
              <div>
                <h2 id="cv-content" className="text-lg font-semibold">
                  What's on the CV
                </h2>
                <p className="mt-1 text-sm text-stone-600">
                  {draft.offeredItems === undefined
                    ? "So far that's everything in your profile, and it changes when your profile does. Choose, order and reword it for this CV."
                    : "Names, dates and links come from your profile. Everything else you can choose and reword for this CV."}
                </p>
              </div>
              <ProfileChanges
                draft={draft}
                updateDraft={updateDraft}
                profile={profile}
              />
              <HeadlineAndSummary {...parts} draftIndex={index} />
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
