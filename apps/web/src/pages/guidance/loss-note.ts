// What deleting advice costs the approaches saved with CVs: the fewest and the most
// recommendations that go, when that's still to be chosen.
export function lossNote(fewest: number, most = fewest): string | undefined {
  if (most === 0) return undefined;
  const count = `${fewest === most ? "" : "Up to "}${String(most)}`;
  return most === 1
    ? `${count} recommendation for your CVs goes with it.`
    : `${count} recommendations for your CVs go with it.`;
}
