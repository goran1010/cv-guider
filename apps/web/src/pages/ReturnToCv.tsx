import { Link } from "react-router";
import { useCvItCameFrom } from "../from-cv.ts";

// at the top of a page that was opened from a CV
export function ReturnToCv() {
  const cv = useCvItCameFrom();
  if (cv === undefined) return null;
  return (
    <p className="mb-2 text-sm">
      <Link to={cv.to} className="text-accent-800 hover:underline">
        ← Back to {cv.name}
      </Link>
    </p>
  );
}
