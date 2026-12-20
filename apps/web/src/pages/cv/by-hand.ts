// the state of a link to a CV that the person has just said they'll write themselves
export const BY_HAND = { byHand: true };

export function isByHand(state: unknown): boolean {
  return typeof state === "object" && state !== null && "byHand" in state;
}
