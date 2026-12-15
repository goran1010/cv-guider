import { describe, expect, it } from "vitest";
import { ID_PREFIXES, idSchema, newId, profileItemIdSchema } from "./id.ts";

describe("newId", () => {
  it.each(ID_PREFIXES)("makes %s IDs that its own schema accepts", (prefix) => {
    const id = newId(prefix);
    expect(id).toMatch(new RegExp(`^${prefix}_[0-9a-z]{8}$`));
    expect(idSchema(prefix).safeParse(id).success).toBe(true);
  });

  it("doesn't repeat itself across 10,000 IDs", () => {
    const ids = new Set(Array.from({ length: 10_000 }, () => newId("work")));
    expect(ids.size).toBe(10_000);
  });
});

describe("idSchema", () => {
  it.each([
    ["a different prefix", "gl_k3f9x2ab"],
    ["a short suffix", "work_k3f9x2a"],
    ["a long suffix", "work_k3f9x2abc"],
    ["uppercase", "work_K3F9X2AB"],
    ["no prefix", "k3f9x2ab"],
    ["a UUID", "7c9e6679-7425-40de-944b-e07fc1f90ae7"],
  ])("rejects %s", (_case, id) => {
    expect(idSchema("work").safeParse(id).success).toBe(false);
  });

  it("accepts any of several prefixes", () => {
    const schema = idSchema("work", "proj");
    expect(schema.safeParse("work_k3f9x2ab").success).toBe(true);
    expect(schema.safeParse("proj_k3f9x2ab").success).toBe(true);
    expect(schema.safeParse("edu_k3f9x2ab").success).toBe(false);
  });

  it("names the expected prefix in its error", () => {
    const result = idSchema("work").safeParse("gl_k3f9x2ab");
    expect(result.error?.issues[0]?.message).toBe(
      "Expected an ID starting with work_",
    );
  });
});

describe("profileItemIdSchema", () => {
  it("accepts profile items and rejects other IDs", () => {
    expect(profileItemIdSchema.safeParse("skill_k3f9x2ab").success).toBe(true);
    expect(profileItemIdSchema.safeParse("gl_k3f9x2ab").success).toBe(false);
    expect(profileItemIdSchema.safeParse("draft_k3f9x2ab").success).toBe(false);
  });
});
