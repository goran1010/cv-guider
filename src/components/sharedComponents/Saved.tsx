import { Check, TriangleAlert } from "lucide-react";
import { useState } from "react";
import {
  useWorkspaceState,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";

// Beside the title where things are typed, so nobody looks for a button that saves.
// "Saved" comes with the first change and stays; a new key, for each tab, takes it away.
export function Saved() {
  const store = useWorkspaceStore();
  const state = useWorkspaceState();
  const [before] = useState(state);
  const isSaved =
    store.persistent && state.status === "ready" && !state.saveFailed;
  const Icon = isSaved ? Check : TriangleAlert;
  return (
    // keeps its place while it's empty, so nothing moves under the person's typing
    <span role="status" className="inline-flex min-h-5 min-w-18">
      {(!isSaved || state !== before) && (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
            isSaved
              ? "bg-accent-50 text-accent-800"
              : "bg-amber-100 text-amber-900"
          }`}
        >
          <Icon className="size-3.5 shrink-0" />
          {isSaved ? "Saved" : "Not saved"}
        </span>
      )}
    </span>
  );
}
