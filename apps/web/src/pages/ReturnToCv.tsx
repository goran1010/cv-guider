import { Link } from "react-router";
import { useCvItCameFrom } from "../from-cv.ts";

// at the top of a page that was opened from a CV
export function ReturnToCv() {
  const draft = useCvItCameFrom();
  if (draft === undefined) return null;
  return (
    <p className="mb-2 text-sm">
      <Link to={`/cvs/${draft.id}`} className="text-accent-800 hover:underline">
        ← Back to {draft.name.trim() || "Untitled CV"}
      </Link>
    </p>
  );
}
