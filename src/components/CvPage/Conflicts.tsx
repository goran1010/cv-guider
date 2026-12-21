import { useId } from "react";
import { Link } from "react-router";
import type { Conflict } from "../../core/index.ts";
import { useFromHere } from "../../customHooks/useWayBack.ts";
import { GuidelineList } from "./GuidelineList.tsx";

export function Conflicts({ conflicts }: { conflicts: readonly Conflict[] }) {
  const headingId = useId();
  const fromHere = useFromHere();
  if (conflicts.length === 0) return null;
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="space-y-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
    >
      <h3 id={headingId} className="font-medium">
        Where the advice disagrees
      </h3>
      <ul className="space-y-3">
        {conflicts.map(({ description, guidelineIds, suggestion }) => (
          <li key={description} className="space-y-1.5">
            <p>{description}</p>
            <ul className="list-disc space-y-1 pl-5">
              <GuidelineList ids={guidelineIds} />
            </ul>
            <p>
              <span className="font-medium">What the AI suggests:</span>{" "}
              <span>{suggestion}</span>
            </p>
          </li>
        ))}
      </ul>
      <p>
        Rather settle it yourself?{" "}
        <Link className="underline" to="/guidance" state={fromHere}>
          Turn one off
        </Link>{" "}
        and plan it again.
      </p>
    </div>
  );
}
