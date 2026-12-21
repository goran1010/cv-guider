const BREAKS = ["\n\n", "\n", ". ", " "];

// The end of a paragraph, line, sentence or word: the first one after target, or the
// last one before it when limit comes sooner.
function breakNear(text: string, target: number, limit: number): number {
  for (const separator of BREAKS) {
    const after = text.indexOf(separator, target);
    const end =
      after !== -1 && after < limit
        ? after
        : text.lastIndexOf(separator, target);
    if (end <= target / 2) continue;
    // a sentence keeps its full stop
    if (separator === ". ") return end + 1;
    return end;
  }
  return target;
}

// Parts of about the same length, none longer than limit characters.
function splitText(text: string, limit: number): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > limit) {
    const target = Math.ceil(rest.length / Math.ceil(rest.length / limit));
    const end = breakNear(rest, target, limit);
    parts.push(rest.slice(0, end).trimEnd());
    rest = rest.slice(end).trimStart();
  }
  return [...parts, rest];
}

export { splitText };
