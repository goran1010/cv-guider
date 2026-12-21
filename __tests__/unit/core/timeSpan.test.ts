import { describe, expect, test } from "vitest";
import { timeSpan, type TimeSpan } from "../../../src/core/timeSpan.ts";

const NOW = new Date("2026-12-19T09:00:00.000Z");

describe("timeSpan", () => {
  test.each<[string, string | undefined, string | undefined, TimeSpan]>([
    [
      "a finished job",
      "2016-09",
      "2024-06",
      { current: false, length: "7 years 9 months" },
    ],
    [
      "one that's still going on",
      "2025-11",
      undefined,
      { current: true, length: "1 year 1 month" },
    ],
    [
      "less than a year",
      "2024-07",
      "2025-01",
      { current: false, length: "6 months" },
    ],
    [
      "whole years",
      "2022-01",
      "2024-01",
      { current: false, length: "2 years" },
    ],
    [
      "a single month",
      "2025-03",
      "2025-03",
      { current: false, length: "up to a month" },
    ],
    ["only years", "2017", "2021", { current: false, length: "about 4 years" }],
    [
      "a year and a month",
      "2020",
      undefined,
      { current: true, length: "about 6 years" },
    ],
    [
      "a single year",
      "2020",
      "2020",
      { current: false, length: "up to a year" },
    ],
    [
      "an end that's still to come",
      "2024-10",
      "2027-06",
      { current: true, length: "2 years 2 months" },
    ],
    ["a start that's still to come", "2027-02", undefined, { current: false }],
    ["only an end", undefined, "2021-05", { current: false }],
    ["no dates", undefined, undefined, {}],
    ["a date still being typed", "20", undefined, {}],
  ])("works out %s", (_, startDate, endDate, expected) => {
    expect(timeSpan({ startDate, endDate }, NOW)).toEqual(expected);
  });
});
