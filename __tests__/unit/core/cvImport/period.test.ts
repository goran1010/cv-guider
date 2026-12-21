import { describe, expect, test } from "vitest";
import {
  datesIn,
  dayComesFirst,
  periodIn,
} from "../../../../src/core/cvImport/period.ts";

describe("periodIn", () => {
  test.each([
    ["Mar 2019 - Jan 2026", "2019-03", "2026-01"],
    ["September 2025 to October 2025", "2025-09", "2025-10"],
    ["Sept. 2021 – Aug. '22", "2021-09", "2022-08"],
    ["May - Aug 2022", "2022-05", "2022-08"],
    ["06/2022 – 08/2023", "2022-06", "2023-08"],
    ["2021-08 / 2022-01", "2021-08", "2022-01"],
    ["2014-2016", "2014", "2016"],
    ["2019–21", "2019", "2021"],
    ["2019/20", "2019", "2020"],
    ["Summer 2015", "2015", "2015"],
    ["2024", "2024", "2024"],
  ])("reads %s", (text, startDate, endDate) => {
    expect(periodIn(text)).toEqual({ startDate, endDate });
  });

  test.each([
    ["06/2022 – present", "2022-06"],
    ["Feb 2026 - Present", "2026-02"],
    ["Since March 2021", "2021-03"],
    ["2023 – now", "2023"],
  ])("leaves the end open for %s", (text, startDate) => {
    expect(periodIn(text)).toEqual({ startDate });
  });

  test.each([
    ["finished April 2026", "2026-04"],
    ["Expected June 2027", "2027-06"],
  ])("takes %s as the end alone", (text, endDate) => {
    expect(periodIn(text)).toEqual({ endDate });
  });

  test("needs to know which number is the day, and takes the year without it", () => {
    expect(periodIn("01/09/2021 – Present", true)).toEqual({
      startDate: "2021-09",
    });
    expect(periodIn("01/09/2021 – Present", false)).toEqual({
      startDate: "2021-01",
    });
    expect(periodIn("01/09/2021 – Present")).toEqual({ startDate: "2021" });
  });

  test.each(["three years", "Present", "", "room 1204"])(
    'finds no date in "%s"',
    (text) => {
      expect(periodIn(text)).toBeNull();
    },
  );
});

describe("dayComesFirst", () => {
  test("goes by a date that can be read in one way only", () => {
    expect(dayComesFirst("01/09/2021 - 02/10/2022")).toBeUndefined();
    expect(dayComesFirst("01/02/2019 – 31/08/2021")).toBe(true);
    expect(dayComesFirst("01/02/2019 – 08/31/2021")).toBe(false);
  });
});

describe("datesIn", () => {
  test("gives each date as it's written", () => {
    expect(datesIn("Since March 2021, 06/2022 – 31/08/2023")).toEqual([
      "March 2021",
      "06/2022",
      "31/08/2023",
    ]);
  });
});
