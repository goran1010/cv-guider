import { describe, expect, test } from "vitest";
import {
  datesIn,
  dayComesFirst,
  periodIn,
} from "../../../../src/core/cvImport/period.ts";

describe("periodIn", () => {
  test("reads months written in words", () => {
    expect(periodIn("Mar 2019 - Jan 2026")).toEqual({
      startDate: "2019-03",
      endDate: "2026-01",
    });
    expect(periodIn("September 2025 to October 2025")).toEqual({
      startDate: "2025-09",
      endDate: "2025-10",
    });
    expect(periodIn("Sept. 2021 – Aug. '22")).toEqual({
      startDate: "2021-09",
      endDate: "2022-08",
    });
    expect(periodIn("May - Aug 2022")).toEqual({
      startDate: "2022-05",
      endDate: "2022-08",
    });
  });

  test("reads months written in numbers", () => {
    expect(periodIn("06/2022 – 08/2023")).toEqual({
      startDate: "2022-06",
      endDate: "2023-08",
    });
    expect(periodIn("2021-08 / 2022-01")).toEqual({
      startDate: "2021-08",
      endDate: "2022-01",
    });
  });

  test("reads years, also a second one that's shortened", () => {
    expect(periodIn("2014-2016")).toEqual({
      startDate: "2014",
      endDate: "2016",
    });
    expect(periodIn("2019–21")).toEqual({ startDate: "2019", endDate: "2021" });
    expect(periodIn("2019/20")).toEqual({ startDate: "2019", endDate: "2020" });
  });

  test("takes one year as a whole period", () => {
    expect(periodIn("Summer 2015")).toEqual({
      startDate: "2015",
      endDate: "2015",
    });
    expect(periodIn("2024")).toEqual({ startDate: "2024", endDate: "2024" });
  });

  test("leaves the end open for a period that goes on", () => {
    expect(periodIn("06/2022 – present")).toEqual({ startDate: "2022-06" });
    expect(periodIn("Feb 2026 - Present")).toEqual({ startDate: "2026-02" });
    expect(periodIn("Since March 2021")).toEqual({ startDate: "2021-03" });
    expect(periodIn("2023 – now")).toEqual({ startDate: "2023" });
  });

  test("takes a date something was or will be finished by as the end alone", () => {
    expect(periodIn("finished April 2026")).toEqual({ endDate: "2026-04" });
    expect(periodIn("Expected June 2027")).toEqual({ endDate: "2027-06" });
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

  test("finds no date in words without one", () => {
    expect(periodIn("three years")).toBeNull();
    expect(periodIn("Present")).toBeNull();
    expect(periodIn("")).toBeNull();
    expect(periodIn("room 1204")).toBeNull();
  });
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
