import { useEffect, useRef, useState, type RefObject } from "react";

// whether an element is at least this wide, for what can't adapt with CSS
export function useIsWide<Element extends HTMLElement>(
  minWidth: number,
): [RefObject<Element | null>, boolean] {
  const ref = useRef<Element>(null);
  const [isWide, setIsWide] = useState(false);

  useEffect(() => {
    if (ref.current === null) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries.at(-1)?.contentRect.width ?? 0;
      setIsWide(width >= minWidth);
    });
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
    };
  }, [minWidth]);

  return [ref, isWide];
}
