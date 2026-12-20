import type { CvDraft } from "@cv-guider/core";
import type { Update } from "../../fields/update.ts";
import type { IssuePath } from "../../workspace/hooks.ts";
import { PreferencesForm } from "./PreferencesForm.tsx";
import { WriteWithAi } from "./WriteWithAi.tsx";

interface AiTabProps {
  draft: CvDraft;
  draftIndex: number;
  updateDraft: Update<CvDraft>;
  path: IssuePath;
}

// everything the AI does on a CV, with the settings only it uses
export function AiTab({ draft, draftIndex, updateDraft, path }: AiTabProps) {
  return (
    <>
      <PreferencesForm draft={draft} updateDraft={updateDraft} path={path} />
      <WriteWithAi
        draft={draft}
        draftIndex={draftIndex}
        updateDraft={updateDraft}
      />
    </>
  );
}
