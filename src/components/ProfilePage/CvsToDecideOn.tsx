import { RefreshCw } from "lucide-react";
import { Link } from "react-router";
import { profileChanges } from "../../core/index.ts";
import { byLastEdit } from "../../utils/nextStep.ts";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";

// the CVs that don't have by themselves what was changed here
export function CvsToDecideOn() {
  const { drafts, profile } = useWorkspace();
  const waiting = drafts
    .toSorted(byLastEdit)
    .map((draft) => ({ draft, count: profileChanges(draft, profile).length }))
    .filter(({ count }) => count > 0);

  return (
    <div role="status" className="max-md:order-last">
      {waiting.length > 0 && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">
          <p className="flex gap-2">
            <RefreshCw className="mt-0.5 size-4 shrink-0" />
            {waiting.length === 1
              ? "One CV has its own text or choice of entries, so you decide there what to take over:"
              : "These CVs have their own text or choice of entries, so you decide there what to take over:"}
          </p>
          <ul className="mt-2 flex flex-col gap-1.5 pl-6">
            {waiting.map(({ draft, count }) => (
              <li key={draft.id}>
                <Link
                  to={`/cvs/${draft.id}`}
                  className="font-medium break-words underline"
                >
                  {draft.name.trim() || "Untitled CV"}
                </Link>{" "}
                <span className="text-sky-900">
                  {count === 1 ? "1 change" : `${String(count)} changes`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
