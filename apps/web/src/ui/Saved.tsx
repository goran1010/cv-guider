import { Check, TriangleAlert } from "lucide-react";
import { useWorkspaceState, useWorkspaceStore } from "../workspace/hooks.ts";

// beside the title where things are typed, so nobody looks for a button that saves
export function Saved() {
  const store = useWorkspaceStore();
  const state = useWorkspaceState();
  const isSaved =
    store.persistent && state.status === "ready" && !state.saveFailed;
  const Icon = isSaved ? Check : TriangleAlert;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
        isSaved ? "bg-accent-50 text-accent-800" : "bg-amber-100 text-amber-900"
      }`}
    >
      <Icon className="size-3.5 shrink-0" />
      {isSaved ? "Saved" : "Not saved"}
    </span>
  );
}
