import { useEffect, useRef, useState, type RefObject } from "react";

// whether an element has been on the screen yet, or almost
export function useIsNear<Element extends HTMLElement>(): [
  RefObject<Element | null>,
  boolean,
] {
  const ref = useRef<Element>(null);
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    if (ref.current === null || isNear) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          setIsNear(true);
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
    };
  }, [isNear]);

  return [ref, isNear];
}
