import { describe, expect, it } from "vitest";
import { itemAt, sampleProfile } from "../testing/samples.ts";
import { profileSchema, type Profile } from "./profile.ts";

function issuePaths(profile: unknown): string[] {
  const result = profileSchema.safeParse(profile);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join("."));
}

function withChange(change: (profile: Profile) => void): Profile {
  const profile = sampleProfile();
  change(profile);
  return profile;
}

describe("profileSchema", () => {
  it("accepts the sample profile", () => {
    expect(issuePaths(sampleProfile())).toEqual([]);
  });

  it("accepts a new profile with only a name", () => {
    expect(
      issuePaths({
        basics: { name: "Alex Morgan", links: [] },
        work: [],
        projects: [],
        education: [],
        certificates: [],
        awards: [],
        volunteer: [],
        languages: [],
        skills: [],
        notes: "",
      }),
    ).toEqual([]);
  });

  it.each<[string, (profile: Profile) => void, string]>([
    [
      "a blank name",
      (p) => {
        p.basics.name = " ";
      },
      "basics.name",
    ],
    [
      "an invalid email",
      (p) => {
        p.basics.email = "alex-at-example";
      },
      "basics.email",
    ],
    [
      "a javascript: link",
      (p) => {
        itemAt(p.basics.links).url = "javascript:alert(1)";
      },
      "basics.links.0.url",
    ],
    [
      "a project ID on a work item",
      (p) => {
        itemAt(p.work).id = "proj_a1b2c3d4";
      },
      "work.0.id",
    ],
    [
      "a date that isn't YYYY or YYYY-MM",
      (p) => {
        itemAt(p.work).startDate = "March 2022";
      },
      "work.0.startDate",
    ],
    [
      "an end date before the start date",
      (p) => {
        itemAt(p.work).endDate = "2021";
      },
      "work.0.endDate",
    ],
    [
      "a blank highlight",
      (p) => {
        itemAt(p.work).highlights = [""];
      },
      "work.0.highlights.0",
    ],
    [
      "an unknown field",
      (p) => {
        Object.assign(itemAt(p.work), { salary: "90k" });
      },
      "work.0",
    ],
    [
      "an unknown project kind",
      (p) => {
        Object.assign(itemAt(p.projects), { kind: "hobby" });
      },
      "projects.0.kind",
    ],
    [
      "a non-http repository URL",
      (p) => {
        itemAt(p.projects).repoUrl = "ftp://git.example.com/tidy-tabs";
      },
      "projects.0.repoUrl",
    ],
    [
      "a language ID on a skill group",
      (p) => {
        itemAt(p.skills).id = "lang_c9d0e1f2";
      },
      "skills.0.id",
    ],
    [
      "an ID used twice",
      (p) => {
        p.skills.push({ ...itemAt(p.skills), group: "Tools" });
      },
      "skills.1.id",
    ],
  ])("rejects %s", (_case, change, path) => {
    expect(issuePaths(withChange(change))).toEqual([path]);
  });

  it.each([
    ["2021-03", "2021"],
    ["2021", "2021-02"],
    ["2021-03", "2021-03"],
  ])("accepts %s to %s as chronological", (startDate, endDate) => {
    const profile = withChange((p) => {
      Object.assign(itemAt(p.work), { startDate, endDate });
    });
    expect(issuePaths(profile)).toEqual([]);
  });
});
