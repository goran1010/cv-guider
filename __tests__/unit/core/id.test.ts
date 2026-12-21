import { describe, expect, test } from "vitest";
import {
  ID_PREFIXES,
  idSchema,
  idsIn,
  newId,
  profileItemIdSchema,
  replaceIds,
} from "../../../src/core/id.ts";

describe("newId", () => {
  test.each(ID_PREFIXES)(
    "makes %s IDs that its own schema accepts",
    (prefix) => {
      const id = newId(prefix);
      expect(id).toMatch(new RegExp(`^${prefix}_[0-9a-z]{8}$`));
      expect(idSchema(prefix).safeParse(id).success).toBe(true);
    },
  );

  test("doesn't repeat itself across 10,000 IDs", () => {
    const ids = new Set(Array.from({ length: 10_000 }, () => newId("work")));
    expect(ids.size).toBe(10_000);
  });
});

describe("IDs in a text", () => {
  const text = "Lead with proj_k3f9x2ab (gl_k3f9x2ac), then proj_k3f9x2ad";

  test("are found, whatever their kind", () => {
    expect(idsIn(text)).toEqual([
      "proj_k3f9x2ab",
      "gl_k3f9x2ac",
      "proj_k3f9x2ad",
    ]);
    expect(idsIn("Ran the work_queue and skill_matrix tools")).toEqual([]);
  });

  test("are replaced by the names that are known", () => {
    const names = new Map([
      ["proj_k3f9x2ab", "Note Weaver"],
      ["gl_k3f9x2ac", '"Keep it short"'],
    ]);
    expect(replaceIds(text, names)).toBe(
      'Lead with Note Weaver ("Keep it short"), then proj_k3f9x2ad',
    );
  });
});

describe("idSchema", () => {
  test.each([
    ["a different prefix", "gl_k3f9x2ab"],
    ["a short suffix", "work_k3f9x2a"],
    ["a long suffix", "work_k3f9x2abc"],
    ["uppercase", "work_K3F9X2AB"],
    ["no prefix", "k3f9x2ab"],
    ["a UUID", "7c9e6679-7425-40de-944b-e07fc1f90ae7"],
  ])("rejects %s", (_case, id) => {
    expect(idSchema("work").safeParse(id).success).toBe(false);
  });

  test("accepts any of several prefixes", () => {
    const schema = idSchema("work", "proj");
    expect(schema.safeParse("work_k3f9x2ab").success).toBe(true);
    expect(schema.safeParse("proj_k3f9x2ab").success).toBe(true);
    expect(schema.safeParse("edu_k3f9x2ab").success).toBe(false);
  });

  test("names the expected prefix in its error", () => {
    const result = idSchema("work").safeParse("gl_k3f9x2ab");
    expect(result.error?.issues[0]?.message).toBe(
      "Expected an ID starting with work_",
    );
  });
});

describe("profileItemIdSchema", () => {
  test("accepts profile items and rejects other IDs", () => {
    expect(profileItemIdSchema.safeParse("skill_k3f9x2ab").success).toBe(true);
    expect(profileItemIdSchema.safeParse("gl_k3f9x2ab").success).toBe(false);
    expect(profileItemIdSchema.safeParse("draft_k3f9x2ab").success).toBe(false);
  });
});
