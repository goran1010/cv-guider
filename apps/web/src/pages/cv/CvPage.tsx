import { mergeCv, type CvDraft } from "@cv-guider/core";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { FieldNotesContext } from "../../fields/notes.ts";
import { ButtonLink } from "../../ui/Button.tsx";
import { PageHeading } from "../../ui/PageHeading.tsx";
import { useUpdateDraft, useWorkspace } from "../../workspace/hooks.ts";
import { AiTab } from "./AiTab.tsx";
import { CvPreview } from "./CvPreview.tsx";
import { CvTabs } from "./CvTabs.tsx";
import { draftNotes } from "./draft-notes.ts";
import { EditTab } from "./EditTab.tsx";
import { panelId, tabId, useCvTab, type CvTab } from "./use-cv-tab.ts";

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

interface PanelProps {
  id: CvTab;
  // the closed ones stay on the page, hidden, so what the AI is doing there goes on
  open: CvTab;
  className: string;
  children: ReactNode;
}

function Panel({ id, open, className, children }: PanelProps) {
  return (
    <div
      role="tabpanel"
      id={panelId(id)}
      aria-labelledby={tabId(id)}
      hidden={id !== open}
      className={`flex flex-col gap-4 ${className}`}
    >
      {children}
    </div>
  );
}

function CvEditor({ draft, index }: { draft: CvDraft; index: number }) {
  const { profile } = useWorkspace();
  const updateDraft = useUpdateDraft(draft.id);
  const { tab, isWide, show } = useCvTab();
  const path = ["drafts", index];
  const parts = { draft, draftIndex: index, updateDraft, profile, path };
  const notes = draftNotes(draft, profile, path);

  return (
    <FieldNotesContext value={notes}>
      <div className="lg:flex lg:items-start lg:gap-8">
        {/* on a phone its parts are in the outer box, which keeps the tabs in view all the way down */}
        <div className="max-lg:contents lg:min-w-0 lg:flex-1">
          <p className="mb-2 text-sm">
            <Link to="/cvs" className="text-accent-800 hover:underline">
              ← All CVs
            </Link>
          </p>
          <PageHeading title={draft.name.trim() || "Untitled CV"} />
          <CvTabs tab={tab} hasPreview={!isWide} onSelect={show} />
          <Panel id="edit" open={tab} className="pt-4">
            <EditTab {...parts} />
          </Panel>
          <Panel
            id="ai"
            open={tab}
            className="rounded-b-lg border border-t-0 border-indigo-200 bg-indigo-50 p-4"
          >
            <AiTab {...parts} />
          </Panel>
        </div>
        <CvPreview
          cv={mergeCv(draft, profile)}
          length={draft.preferences.length}
          checks={notes.checksUnder(path)}
          tab={isWide ? undefined : tab}
        />
      </div>
    </FieldNotesContext>
  );
}
