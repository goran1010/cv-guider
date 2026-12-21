import type { Guideline } from "../schemas/guideline.ts";

// Whose advice a guideline is decides which of two wins when they disagree. The strongest
// first, with the names the prompts use for them.
const GUIDELINE_GROUPS = [
  { origin: "user", name: "written by the person" },
  { origin: "extracted", name: "from sources the person added" },
  { origin: "default-pack", name: "default advice" },
] as const satisfies { origin: Guideline["origin"]; name: string }[];

function strengthOf({ origin }: Pick<Guideline, "origin">): number {
  return -GUIDELINE_GROUPS.findIndex((group) => group.origin === origin);
}

export { GUIDELINE_GROUPS, strengthOf };
