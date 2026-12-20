import { useCvItCameFrom } from "../from-cv.ts";
import { BackLink } from "../ui/BackLink.tsx";

// at the top of a page that was opened from a CV
export function ReturnToCv() {
  const cv = useCvItCameFrom();
  if (cv === undefined) return null;
  return <BackLink to={cv.to}>Back to {cv.name}</BackLink>;
}
