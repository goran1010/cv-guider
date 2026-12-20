import type { CvDraft } from "@cv-guider/core";
import { useLocation, useMatch } from "react-router";
import { useWorkspace } from "./workspace/hooks.ts";

// the state of a link that's on a CV's page, so the page it leads to can offer the way back
export function useFromThisCv(): { fromCv: string } | undefined {
  const draftId = useMatch("/cvs/:draftId")?.params.draftId;
  return draftId === undefined ? undefined : { fromCv: draftId };
}

export function useCvItCameFrom(): CvDraft | undefined {
  const state: unknown = useLocation().state;
  const { drafts } = useWorkspace();
  if (typeof state !== "object" || state === null || !("fromCv" in state)) {
    return undefined;
  }
  return drafts.find(({ id }) => id === state.fromCv);
}
