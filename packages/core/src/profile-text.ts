// only the year counts: months would make every number up to 12 look supported
const DATE_KEYS = new Set(["startDate", "endDate", "date"]);

// IDs aren't text, and how long an item ran says nothing about what was done in it
const SKIPPED_KEYS = new Set(["id", "length"]);

// every text in a piece of a profile
export function textOf(value: unknown, key?: string): string[] {
  if (typeof value === "string") {
    return [
      key !== undefined && DATE_KEYS.has(key) ? value.slice(0, 4) : value,
    ];
  }
  if (Array.isArray(value)) return value.flatMap((entry) => textOf(entry, key));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([entryKey, entry]) =>
    SKIPPED_KEYS.has(entryKey) ? [] : textOf(entry, entryKey),
  );
}
