import { useSyncExternalStore } from "react";

// where the preview stands beside the rest of a CV's page, as in Tailwind's "lg"
export const WIDE_SCREEN = "(width >= 64rem)";

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => {
        media.removeEventListener("change", onChange);
      };
    },
    () => window.matchMedia(query).matches,
  );
}
