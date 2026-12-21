import { httpUrlSchema } from "../core/index.ts";

export const counted = (count: number, one: string) =>
  `${String(count)} ${one}${count === 1 ? "" : "s"}`;

const timestampFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : timestampFormat.format(date);
}

const dayFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeZone: "UTC",
});
const monthFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// when a source was published: a year, a month or a day
export function formatPublished(date: string): string {
  const parsed = new Date(date);
  if (date.length === 4 || Number.isNaN(parsed.getTime())) return date;
  return (date.length === 7 ? monthFormat : dayFormat).format(parsed);
}

// undefined for text that isn't a web address
export function siteOf(url: string): string | undefined {
  if (!httpUrlSchema.safeParse(url).success) return undefined;
  return new URL(url).hostname.replace(/^www\./, "");
}
