export const cardId = (resourceId: string) => `source-${resourceId}`;

// opens the card of a source, and puts the keyboard on it, which scrolls it into view
export function showSource(resourceId: string) {
  const card = document.getElementById(cardId(resourceId));
  if (!(card instanceof HTMLDetailsElement)) return;
  card.open = true;
  card.querySelector("summary")?.focus();
}
