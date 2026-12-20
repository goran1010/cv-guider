import { useLocation, useMatch } from "react-router";
import { useWorkspace } from "./workspace/hooks.ts";

export const IMPORT_PATH = "/profile/import";

type From =
  // search: the open tab, as it is in the address
  { fromCv: string; search: string } | { fromImport: true };

// the state of a link on a CV's page or the import's, so the page it leads to can offer
// the way back
export function useFromHere(): From | undefined {
  const draftId = useMatch("/cvs/:draftId")?.params.draftId;
  const isImport = useMatch(IMPORT_PATH) !== null;
  const { search } = useLocation();
  if (isImport) return { fromImport: true };
  return draftId === undefined ? undefined : { fromCv: draftId, search };
}

export interface WayBack {
  to: string;
  // for "Back to ..." and "Go on with ..."
  name: string;
}

export function useWayBack(): WayBack | undefined {
  const state: unknown = useLocation().state;
  const { drafts } = useWorkspace();
  if (typeof state !== "object" || state === null) return undefined;
  if ("fromImport" in state) {
    return { to: IMPORT_PATH, name: "importing your CV" };
  }
  const draft =
    "fromCv" in state && drafts.find(({ id }) => id === state.fromCv);
  if (!draft) return undefined;
  const search =
    "search" in state && typeof state.search === "string" ? state.search : "";
  return {
    to: `/cvs/${draft.id}${search}`,
    name: draft.name.trim() || "Untitled CV",
  };
}
