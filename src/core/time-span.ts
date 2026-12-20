interface Dated {
  startDate?: string | undefined;
  endDate?: string | undefined;
}

export interface TimeSpan {
  // whether it's still going on; absent when the dates don't say
  current?: boolean;
  // in words, "about" when a date has only a year
  length?: string;
}

const PARTIAL_DATE = /^(\d{4})(?:-(\d{2}))?$/;

interface Point {
  year: number;
  // absent when only the year is known
  month?: number;
}

function toPoint(date: string | undefined): Point | undefined {
  const [, year, month] = PARTIAL_DATE.exec(date ?? "") ?? [];
  if (year === undefined) return undefined;
  return {
    year: Number(year),
    ...(month === undefined ? {} : { month: Number(month) }),
  };
}

// negative when a is before b; months count only when both are known
function difference(a: Point, b: Point): number {
  const years = (a.year - b.year) * 12;
  return a.month === undefined || b.month === undefined
    ? years
    : years + a.month - b.month;
}

const counted = (count: number, unit: string) =>
  `${String(count)} ${unit}${count === 1 ? "" : "s"}`;

function lengthBetween(start: Point, end: Point): string {
  const months = difference(end, start);
  const years = Math.floor(months / 12);
  if (start.month === undefined || end.month === undefined) {
    return years === 0 ? "up to a year" : `about ${counted(years, "year")}`;
  }
  const rest = months % 12;
  return [
    ...(years > 0 ? [counted(years, "year")] : []),
    ...(rest > 0 ? [counted(rest, "month")] : []),
    ...(months === 0 ? ["up to a month"] : []),
  ].join(" ");
}

// What an item's dates say about it, worked out here so the AI doesn't have to.
export function timeSpan(
  { startDate, endDate }: Dated,
  now = new Date(),
): TimeSpan {
  const today = { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
  const start = toPoint(startDate);
  const end = toPoint(endDate);
  if (start === undefined && end === undefined) return {};
  if (start !== undefined && difference(start, today) > 0) {
    return { current: false };
  }
  const current = end === undefined || difference(end, today) > 0;
  return {
    current,
    ...(start === undefined
      ? {}
      : { length: lengthBetween(start, current ? today : end) }),
  };
}
