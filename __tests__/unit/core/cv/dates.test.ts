import { describe, expect, test } from "vitest";
import {
  formatPartialDate,
  formatPeriod,
} from "../../../../src/core/cv/dates.ts";

const en = { language: "en", present: "Present" };

describe("formatPartialDate", () => {
  test.each([
    ["2023", "2023"],
    ["2023-04", "Apr 2023"],
    ["2023-12", "Dec 2023"],
  ])("formats %s as %s", (date, expected) => {
    expect(formatPartialDate(date, "en")).toBe(expected);
  });

  test("names the month in the CV's language", () => {
    expect(formatPartialDate("2023-04", "de")).toBe("Apr. 2023");
  });

  test("shows a date still being typed as it is", () => {
    expect(formatPartialDate("2023-1", "en")).toBe("2023-1");
  });
});

describe("formatPeriod", () => {
  test.each<[string | undefined, string | undefined, string | undefined]>([
    ["2023-02", "2024-06", "Feb 2023 - Jun 2024"],
    ["2023-02", undefined, "Feb 2023 - Present"],
    [undefined, "2026-06", "Jun 2026"],
    ["2025-03", "2025-03", "Mar 2025"],
    ["2019", "2022", "2019 - 2022"],
    [undefined, undefined, undefined],
  ])("%s to %s is %s", (start, end, expected) => {
    expect(formatPeriod(start, end, en)).toBe(expected);
  });
});
