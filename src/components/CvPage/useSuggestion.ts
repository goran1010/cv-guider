import { useState } from "react";
import {
  acceptSuggestion,
  suggestedCv,
  withoutSuggestion,
  type CvDraft,
} from "../../core/index.ts";
import {
  useUpdateDraft,
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import type { CvTab } from "./useCvTab.ts";

// The AI's version of a whole CV while it waits for a decision, and which of the two the
// preview shows: the one that's being worked on, unless the person chooses the other.
export function useSuggestion(draft: CvDraft, tab: CvTab) {
  const store = useWorkspaceStore();
  const { profile } = useWorkspace();
  const updateDraft = useUpdateDraft(draft.id);
  const suggested = suggestedCv(draft, profile);
  const [view, setView] = useState({ tab, isSuggestion: tab === "ai" });
  // what was there before the last version that was used
  const [used, setUsed] = useState<{ earlier: CvDraft | undefined }>();

  if (view.tab !== tab) {
    setView({
      tab,
      isSuggestion: tab === "preview" ? view.isSuggestion : tab === "ai",
    });
  }

  return {
    suggested,
    used,
    isShown: suggested !== undefined && view.isSuggestion,
    show: (isSuggestion: boolean) => {
      setView({ tab, isSuggestion });
    },
    use: () => {
      const state = store.getState();
      if (state.status !== "ready") return;
      const { workspace, earlier } = acceptSuggestion(
        state.workspace,
        draft.id,
      );
      store.update(() => workspace);
      setUsed({ earlier });
    },
    drop: () => {
      updateDraft(withoutSuggestion);
    },
  };
}
