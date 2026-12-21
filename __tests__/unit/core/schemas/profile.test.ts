import { describe, expect, test } from "vitest";
import { issuePaths, withChange } from "../../../../src/core/testing/issues.ts";
import { itemAt, sampleProfile } from "../../../../src/core/testing/samples.ts";
import {
  PHOTO_MAX_LENGTH,
  profileSchema,
  type Profile,
} from "../../../../src/core/schemas/profile.ts";

function profileIssues(change: (profile: Profile) => void = () => undefined) {
  return issuePaths(profileSchema, withChange(sampleProfile(), change));
}

describe("profileSchema", () => {
  test("accepts the sample profile", () => {
    expect(profileIssues()).toEqual([]);
  });

  test("accepts a new profile with only a name", () => {
    expect(
      issuePaths(profileSchema, {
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

  test.each<[string, (profile: Profile) => void, string]>([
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
      "a photo that isn't a JPEG data URL",
      (p) => {
        p.basics.photo = "data:image/png;base64,iVBORw0KGgo=";
      },
      "basics.photo",
    ],
    [
      "a photo over the size cap",
      (p) => {
        p.basics.photo = `data:image/jpeg;base64,${"A".repeat(PHOTO_MAX_LENGTH)}`;
      },
      "basics.photo",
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
    expect(profileIssues(change)).toEqual([path]);
  });

  test.each([
    ["2021-03", "2021"],
    ["2021", "2021-02"],
    ["2021-03", "2021-03"],
  ])("accepts %s to %s as chronological", (startDate, endDate) => {
    expect(
      profileIssues((p) => {
        Object.assign(itemAt(p.work), { startDate, endDate });
      }),
    ).toEqual([]);
  });
});
