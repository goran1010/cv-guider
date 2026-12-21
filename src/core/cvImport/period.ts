const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
const MONTH = String.raw`(?:${MONTHS.map((name) => `${name}|${name.slice(0, 3)}`).join("|")}|sept)\b\.?`;
const YEAR = String.raw`(?:19|20)\d{2}`;

const DATE = new RegExp(
  [
    // 31/08/2021, 8.31.2021
    String.raw`(?<![\d/.-])(?<first>\d{1,2})[/.-](?<second>\d{1,2})[/.-](?<fullYear>${YEAR})(?!\d)`,
    // 2021-08, 2021/08/31
    String.raw`(?<![\d/.-])(?<isoYear>${YEAR})[/.-](?<isoMonth>0[1-9]|1[0-2])(?![\d])`,
    // 08/2021
    String.raw`(?<![\d/.-])(?<month>0?[1-9]|1[0-2])[/.-](?<monthYear>${YEAR})(?!\d)`,
    // August 2021, Aug. '21
    String.raw`(?<![\p{L}])(?<name>${MONTH}),?\s+(?:(?<nameYear>${YEAR})|['\u2019](?<shortYear>\d{2}))(?!\d)`,
    String.raw`(?<!\d)(?<year>${YEAR})(?!\d)`,
  ].join("|"),
  "giu",
);

const OPEN =
  /\b(?:present|current|currently|now|today|ongoing|to date|since)\b/i;
const ONLY_END = /\b(?:until|finished|graduated|completed|expected)\b/i;

// Which number is the day in dates such as 01/09/2021. One date in the text that can be
// read in one way only settles it for all of them; otherwise nobody knows.
function dayComesFirst(text: string): boolean | undefined {
  for (const { groups = {} } of text.matchAll(DATE)) {
    if (Number(groups["first"]) > 12) return true;
    if (Number(groups["second"]) > 12) return false;
  }
  return undefined;
}

function inMonth(year: string, month: string | number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function toDate(
  groups: Record<string, string | undefined>,
  dayFirst: boolean | undefined,
): string {
  const { first, second, fullYear, isoYear, isoMonth, month, monthYear } =
    groups;
  if (first !== undefined && second !== undefined && fullYear !== undefined) {
    if (dayFirst === undefined) return fullYear;
    if (dayFirst) return inMonth(fullYear, second);
    return inMonth(fullYear, first);
  }
  if (isoYear !== undefined && isoMonth !== undefined) {
    return inMonth(isoYear, isoMonth);
  }
  if (month !== undefined && monthYear !== undefined) {
    return inMonth(monthYear, month);
  }
  const { name, nameYear, shortYear, year = "" } = groups;
  if (name === undefined) return year;
  const start = name.slice(0, 3).toLowerCase();
  const number = MONTHS.findIndex((month) => month.startsWith(start)) + 1;
  return inMonth(nameYear ?? `20${shortYear ?? ""}`, number);
}

// "May - Aug 2022" and "2019-21" say the year, or half of it, once for both ends
const ONE_YEAR = new RegExp(
  String.raw`(?<![\p{L}])(${MONTH})(\s*(?:[\u2010-\u2015-]|to)\s*${MONTH},?\s+(${YEAR}))(?!\d)`,
  "giu",
);
const HALF_YEAR = new RegExp(
  String.raw`(?<![\d/.-])(19|20)(\d{2})(\s*(?:[\u2013/]|-(?=1[3-9]|[2-9]))\s*)(\d{2})(?![\d/.-])`,
  "gu",
);

function inFull(text: string): string {
  return text
    .replaceAll(ONE_YEAR, "$1 $3$2")
    .replaceAll(HALF_YEAR, "$1$2$3$1$4");
}

// the dates themselves, as the text has them
function datesIn(text: string): string[] {
  return Array.from(text.matchAll(DATE), ([match]) => match);
}

interface Period {
  startDate?: string;
  endDate?: string;
}

// The dates in a few words such as "Mar 2019 - Jan 2026" or "since 2021". One date alone
// is a whole period, unless the words say which end of it they mean.
function periodIn(text: string, dayFirst?: boolean): Period | null {
  const dates = Array.from(inFull(text).matchAll(DATE), ({ groups = {} }) =>
    toDate(groups, dayFirst),
  );
  const [first, second] = dates;
  if (first === undefined) return null;
  if (OPEN.test(text)) return { startDate: first };
  if (second !== undefined) return { startDate: first, endDate: second };
  if (ONLY_END.test(text)) return { endDate: first };
  return { startDate: first, endDate: first };
}

export { datesIn, dayComesFirst, periodIn };
export type { Period };
