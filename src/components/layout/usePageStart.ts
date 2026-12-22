import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router";

// the keyboard starts at the page's heading, or where the link's #hash points
function focusPageStart(hash: string) {
  const named =
    hash === ""
      ? null
      : document.getElementById(decodeURIComponent(hash.slice(1)));
  const start = named ?? document.querySelector<HTMLElement>("main h1");
  start?.focus({ preventScroll: true });
}

// A new page keeps the browser's place on the old one, often the footer. Pages that
// move the keyboard themselves do so in their own effects, which run before this one.
// The first page counts as shown without its #hash, so an address with one is followed.
function usePageStart() {
  const { pathname, hash } = useLocation();
  const address = pathname + hash;
  const shown = useRef(pathname);
  const focusedOnArrival = useRef<Element | null>(null);

  useLayoutEffect(() => {
    focusedOnArrival.current = document.activeElement;
  }, [address]);

  useEffect(() => {
    if (shown.current === address) return;
    shown.current = address;
    const focused = document.activeElement;
    const isMovedByPage =
      focused !== focusedOnArrival.current && focused !== document.body;
    if (!isMovedByPage) focusPageStart(hash);
  }, [address, hash]);
}

export { focusPageStart, usePageStart };
