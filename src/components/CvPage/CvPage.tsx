import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { mergeCv, type CvDraft } from "../../core/index.ts";
import { FieldNotesContext } from "../../contextData/FieldNotesContext.ts";
import { BackLink } from "../sharedComponents/BackLink.tsx";
import { ButtonLink } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";
import { Saved } from "../sharedComponents/Saved.tsx";
import {
  useUpdateDraft,
  useWorkspace,
} from "../../customHooks/useWorkspace.ts";
import { AiTab } from "./AiTab.tsx";
import { CvPreview } from "./CvPreview.tsx";
import { CvTabs } from "./CvTabs.tsx";
import { draftNotes } from "./utils/draftNotes.ts";
import { EditTab } from "./EditTab.tsx";
import { SuggestionCard } from "./SuggestionCard.tsx";
import { panelId, tabId, useCvTab, type CvTab } from "./useCvTab.ts";
import { useSuggestion } from "./useSuggestion.ts";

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

interface UsedNoticeProps {
  earlier: CvDraft | undefined;
  isOpen: boolean;
}

// where the person goes on after using the AI's version
function UsedNotice({ earlier, isOpen }: UsedNoticeProps) {
  const box = useRef<HTMLDivElement>(null);
  const wasRead = useRef(false);

  useEffect(() => {
    if (!isOpen || wasRead.current) return;
    wasRead.current = true;
    box.current?.focus();
  }, [isOpen]);

  return (
    <div ref={box} tabIndex={-1} className="outline-none">
      <Notice>
        This is the AI's version now. Read it through and change what you like.
        {earlier !== undefined && (
          <>
            {" "}
            What was here before is kept as{" "}
            <Link className="underline" to={`/cvs/${earlier.id}`}>
              {earlier.name}
            </Link>
            .
          </>
        )}
      </Notice>
    </div>
  );
}

function CvEditor({ draft, index }: { draft: CvDraft; index: number }) {
  const { profile } = useWorkspace();
  const updateDraft = useUpdateDraft(draft.id);
  const { tab, isWide, show } = useCvTab();
  const suggestion = useSuggestion(draft, tab);
  const { suggested, used } = suggestion;
  const [isNew, setIsNew] = useState(false);
  const path = ["drafts", index];
  const parts = { draft, draftIndex: index, updateDraft, profile, path };
  const notes = draftNotes(draft, profile, path);
  const decision = {
    onUse() {
      suggestion.use();
      show("edit");
    },
    onKeep() {
      suggestion.drop();
      // the button that was pressed goes, and the keyboard's place with it
      document.getElementById(tabId(tab))?.focus();
    },
  };

  return (
    <FieldNotesContext value={notes}>
      <div className="lg:flex lg:items-start lg:gap-8">
        {/* on a phone its parts are in the outer box, which keeps the tabs in view all the way down */}
        <div className="max-lg:contents lg:min-w-0 lg:flex-1">
          <BackLink to="/cvs">All CVs</BackLink>
          <PageHeading
            title={draft.name.trim() || "Untitled CV"}
            sign={<Saved key={tab} />}
          />
          <CvTabs
            tab={tab}
            hasPreview={!isWide}
            isWaiting={suggested !== undefined}
            onSelect={show}
          />
          <Panel id="edit" open={tab} className="pt-4">
            {used !== undefined && suggested === undefined && (
              <UsedNotice
                // another one is to be read too
                key={draft.writtenBy?.at}
                earlier={used.earlier}
                isOpen={tab === "edit"}
              />
            )}
            <EditTab {...parts} />
          </Panel>
          <Panel
            id="ai"
            open={tab}
            className="rounded-b-lg border border-t-0 border-indigo-200 bg-indigo-50 p-4"
          >
            <AiTab
              {...parts}
              onWritten={() => {
                setIsNew(true);
              }}
              suggestion={
                suggested && (
                  <SuggestionCard
                    suggested={suggested}
                    profile={profile}
                    isNew={isNew}
                    onSee={
                      isWide
                        ? undefined
                        : () => {
                            show("preview");
                          }
                    }
                    {...decision}
                  />
                )
              }
            />
          </Panel>
        </div>
        <CvPreview
          cv={mergeCv(
            suggested && suggestion.isShown ? suggested : draft,
            profile,
          )}
          length={draft.preferences.length}
          checks={notes.checksUnder(path)}
          tab={isWide ? undefined : tab}
          suggestion={
            suggested && {
              isShown: suggestion.isShown,
              onShow: suggestion.show,
              decision: tab === "ai" ? undefined : decision,
            }
          }
        />
      </div>
    </FieldNotesContext>
  );
}
