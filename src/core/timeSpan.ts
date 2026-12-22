interface Dated {
  startDate?: string | undefined;
  endDate?: string | undefined;
}

interface TimeSpan {
  // whether it's still going on; absent when the dates don't say
  current?: boolean;
  // in words, "about" when a date has only a year
  length?: string;
}

const PARTIAL_DATE = /^(\d{4})(?:-(\d{2}))?$/;

interface Point {
  year: number;
  // absent when only the year is known
  month?: number | undefined;
}

function toPoint(date: string | undefined): Point | undefined {
  const [, year, month] = PARTIAL_DATE.exec(date ?? "") ?? [];
  if (year === undefined) return undefined;
  return {
    year: Number(year),
    month: month === undefined ? undefined : Number(month),
  };
}

// negative when a is before b; months count only when both are known
function difference(a: Point, b: Point): number {
  const years = (a.year - b.year) * 12;
  if (a.month === undefined || b.month === undefined) return years;
  return years + a.month - b.month;
}

function counted(count: number, unit: string): string {
  return `${String(count)} ${unit}${count === 1 ? "" : "s"}`;
}

function lengthBetween(start: Point, end: Point): string {
  const months = difference(end, start);
  const years = Math.floor(months / 12);
  if (start.month === undefined || end.month === undefined) {
    return years === 0 ? "up to a year" : `about ${counted(years, "year")}`;
  }
  const rest = months % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(counted(years, "year"));
  if (rest > 0) parts.push(counted(rest, "month"));
  if (months === 0) parts.push("up to a month");
  return parts.join(" ");
}

// What an item's dates say about it, worked out here so the AI doesn't have to.
function timeSpan({ startDate, endDate }: Dated, now = new Date()): TimeSpan {
  const today = { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
  const start = toPoint(startDate);
  const end = toPoint(endDate);
  if (start === undefined && end === undefined) return {};
  if (start !== undefined && difference(start, today) > 0) {
    return { current: false };
  }
  const current = end === undefined || difference(end, today) > 0;
  if (start === undefined) return { current };
  return { current, length: lengthBetween(start, current ? today : end) };
}

export { timeSpan };
export type { TimeSpan };
