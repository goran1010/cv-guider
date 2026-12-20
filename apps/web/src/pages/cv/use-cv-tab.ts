import { useLayoutEffect, useRef } from "react";
import { useSearchParams } from "react-router";
import { useMedia, WIDE_SCREEN } from "../../ui/use-media.ts";

export type CvTab = "edit" | "ai" | "preview";

// the address within a CV's page, for links on it
export const AI_TAB = "?tab=ai";

export const tabId = (tab: CvTab) => `cv-tab-${tab}`;
export const panelId = (tab: CvTab) => `cv-panel-${tab}`;

interface CvTabState {
  tab: CvTab;
  // whether the preview is beside the tabs, not one of them
  isWide: boolean;
  show: (tab: CvTab) => void;
}

// The open tab is in the address, so a reload and the way back from another page land on
// it. Each tab keeps its place on the page while the others are open.
export function useCvTab(): CvTabState {
  const [params, setParams] = useSearchParams();
  const isWide = useMedia(WIDE_SCREEN);
  const asked = params.get("tab");
  const tab =
    asked === "ai" || (asked === "preview" && !isWide) ? asked : "edit";
  const places = useRef<Partial<Record<CvTab, number>>>({});
  const goTo = useRef<number>(undefined);

  useLayoutEffect(() => {
    if (goTo.current === undefined) return;
    window.scrollTo(0, goTo.current);
    goTo.current = undefined;
  }, [tab]);

  return {
    tab,
    isWide,
    show(next) {
      if (next === tab) return;
      places.current[tab] = window.scrollY;
      goTo.current = places.current[next] ?? 0;
      setParams(next === "edit" ? {} : { tab: next }, {
        replace: true,
        preventScrollReset: true,
      });
    },
  };
}
