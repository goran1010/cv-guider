const PARTIAL_DATE = /^(\d{4})(?:-(\d{2}))?$/;

// "2023" stays "2023"; "2023-04" becomes "Apr 2023" in the CV's language.
// Anything else (a date still being typed) is shown as it is.
function formatPartialDate(date: string, language: string): string {
  const match = PARTIAL_DATE.exec(date);
  if (!match) return date;
  const [, year, month] = match;
  if (month === undefined) return year ?? date;
  return new Intl.DateTimeFormat(language, {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1)));
}

function formatPeriod(
  start: string | undefined,
  end: string | undefined,
  { language, present }: { language: string; present: string },
): string | undefined {
  if (start === undefined) {
    return end === undefined ? undefined : formatPartialDate(end, language);
  }
  const from = formatPartialDate(start, language);
  if (end === undefined) return `${from} - ${present}`;
  const to = formatPartialDate(end, language);
  return from === to ? from : `${from} - ${to}`;
}

export { formatPartialDate, formatPeriod };
