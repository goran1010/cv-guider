// only the year counts: months would make every number up to 12 look supported
const DATE_KEYS = new Set(["startDate", "endDate", "date"]);

// IDs aren't text, and how long an item ran says nothing about what was done in it
const SKIPPED_KEYS = new Set(["id", "length"]);

// every text in a piece of a profile
function textOf(value: unknown, key?: string): string[] {
  if (typeof value === "string") {
    if (key !== undefined && DATE_KEYS.has(key)) return [value.slice(0, 4)];
    return [value];
  }
  if (Array.isArray(value)) return value.flatMap((entry) => textOf(entry, key));
  if (typeof value !== "object" || value === null) return [];

  const texts: string[] = [];
  for (const [entryKey, entry] of Object.entries(value)) {
    if (!SKIPPED_KEYS.has(entryKey)) texts.push(...textOf(entry, entryKey));
  }
  return texts;
}

export { textOf };
