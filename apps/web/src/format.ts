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
