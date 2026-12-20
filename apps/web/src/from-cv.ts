import type { CvDraft } from "@cv-guider/core";
import { useLocation, useMatch } from "react-router";
import { useWorkspace } from "./workspace/hooks.ts";

interface FromCv {
  fromCv: string;
  // the open tab, as it is in the address
  search: string;
}

// the state of a link that's on a CV's page, so the page it leads to can offer the way back
export function useFromThisCv(): FromCv | undefined {
  const draftId = useMatch("/cvs/:draftId")?.params.draftId;
  const { search } = useLocation();
  return draftId === undefined ? undefined : { fromCv: draftId, search };
}

export interface CvToGoBackTo {
  draft: CvDraft;
  name: string;
  to: string;
}

export function useCvItCameFrom(): CvToGoBackTo | undefined {
  const state: unknown = useLocation().state;
  const { drafts } = useWorkspace();
  if (typeof state !== "object" || state === null || !("fromCv" in state)) {
    return undefined;
  }
  const draft = drafts.find(({ id }) => id === state.fromCv);
  if (draft === undefined) return undefined;
  const search =
    "search" in state && typeof state.search === "string" ? state.search : "";
  return {
    draft,
    name: draft.name.trim() || "Untitled CV",
    to: `/cvs/${draft.id}${search}`,
  };
}
