import type { ReplacingCost } from "../../../core/index.ts";

// What deleting advice costs the approaches saved with CVs: the fewest and the most
// recommendations that go, when that's still to be chosen.
export function lossNote(fewest: number, most = fewest): string | undefined {
  if (most === 0) return undefined;
  const count = `${fewest === most ? "" : "Up to "}${String(most)}`;
  return most === 1
    ? `${count} recommendation for your CVs goes with it.`
    : `${count} recommendations for your CVs go with it.`;
}

// What reading a source again costs, when it costs anything.
export function replaceNote({
  changed,
  recommendations,
}: ReplacingCost): string | undefined {
  const notes = [
    changed === 0
      ? undefined
      : `You changed ${String(changed)} of the guidelines from it, and that's undone.`,
    lossNote(recommendations),
  ].filter((note) => note !== undefined);
  return notes.length === 0 ? undefined : notes.join(" ");
}
