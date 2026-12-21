import { describe, expect, test } from "vitest";
import type * as z from "zod";
import {
  httpUrlSchema,
  partialDateSchema,
  textSchema,
  timestampSchema,
} from "../../../../src/core/schemas/common.ts";

function accepts(schema: z.ZodType, value: unknown): boolean {
  return schema.safeParse(value).success;
}

describe("textSchema", () => {
  test("accepts text and rejects blank strings", () => {
    expect(accepts(textSchema, "Frontend developer")).toBe(true);
    expect(accepts(textSchema, "")).toBe(false);
    expect(accepts(textSchema, " \n\t")).toBe(false);
  });
});

describe("partialDateSchema", () => {
  test.each(["2021", "2021-01", "2021-12"])("accepts %s", (value) => {
    expect(accepts(partialDateSchema, value)).toBe(true);
  });

  test.each(["21", "2021-1", "2021-13", "2021-00", "2021-03-05", "March 2021"])(
    "rejects %s",
    (value) => {
      expect(accepts(partialDateSchema, value)).toBe(false);
    },
  );
});

describe("timestampSchema", () => {
  test("accepts what Date produces and rejects plain dates", () => {
    expect(accepts(timestampSchema, new Date().toISOString())).toBe(true);
    expect(accepts(timestampSchema, "2026-12-15")).toBe(false);
  });
});

describe("httpUrlSchema", () => {
  test.each(["https://example.com", "http://example.com/path?q=1"])(
    "accepts %s",
    (value) => {
      expect(accepts(httpUrlSchema, value)).toBe(true);
    },
  );

  test.each([
    "javascript:alert(1)",
    "data:text/html,hi",
    "mailto:alex@example.com",
    "ftp://example.com",
    "example.com",
  ])("rejects %s", (value) => {
    expect(accepts(httpUrlSchema, value)).toBe(false);
  });
});
