import { describe, expect, it } from "vitest";
import {
  WORKSPACE_SCHEMA_VERSION,
  workspaceSchema,
} from "../schemas/workspace.ts";
import { FIXTURE_PERSONAS, FIXTURE_TIME, fixtureProfile } from "./fixtures.ts";
import { issuePaths } from "./issues.ts";
import { itemAt } from "./samples.ts";

// 555-0100 to 555-0199 in North America, 07700 900000 to 900999 in the UK
const FICTIONAL_PHONE = /^\+1 \d{3} 555 01\d{2}$|^\+44 7700 900\d{3}$/;

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(strings);
}

function isExampleDomain(url: string): boolean {
  return /(^|\.)example\.com$/.test(new URL(url).hostname);
}

describe.each(FIXTURE_PERSONAS)("fixture profile %s", (persona) => {
  it("parses with the profile schema", () => {
    expect(() => fixtureProfile(persona)).not.toThrow();
  });

  it("uses only fictional contact details", () => {
    const profile = fixtureProfile(persona);
    const text = strings(profile);
    const urls = text.filter((value) => /^https?:\/\//.test(value));

    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((url) => !isExampleDomain(url))).toEqual([]);
    expect(
      text.filter(
        (value) => value.includes("@") && !value.endsWith("@example.com"),
      ),
    ).toEqual([]);
    const { phone } = profile.basics;
    expect(phone === undefined || FICTIONAL_PHONE.test(phone)).toBe(true);
  });

  it("returns a fresh copy on every call", () => {
    const first = fixtureProfile(persona);
    first.basics.name = "Changed";
    itemAt(first.skills).items.push("Changed");

    const second = fixtureProfile(persona);
    expect(second.basics.name).not.toBe("Changed");
    expect(itemAt(second.skills).items).not.toContain("Changed");
  });

  it("fits in a workspace", () => {
    const workspace = {
      schemaVersion: WORKSPACE_SCHEMA_VERSION,
      profile: fixtureProfile(persona),
      resources: [],
      guidelines: [],
      drafts: [],
      updatedAt: FIXTURE_TIME,
    };
    expect(issuePaths(workspaceSchema, workspace)).toEqual([]);
  });
});
