import { describe, expect, test } from "vitest";
import { issuePaths } from "../../../../src/core/testing/issues.ts";
import { itemAt, sampleProfile } from "../../../../src/core/testing/samples.ts";
import {
  PHOTO_MAX_LENGTH,
  profileSchema,
} from "../../../../src/core/schemas/profile.ts";

describe("profileSchema", () => {
  test("accepts the sample profile", () => {
    expect(issuePaths(profileSchema, sampleProfile())).toEqual([]);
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

  test("rejects a blank name", () => {
    const profile = sampleProfile();
    profile.basics.name = " ";

    expect(issuePaths(profileSchema, profile)).toEqual(["basics.name"]);
  });

  test("rejects an invalid email", () => {
    const profile = sampleProfile();
    profile.basics.email = "alex-at-example";

    expect(issuePaths(profileSchema, profile)).toEqual(["basics.email"]);
  });

  test("rejects a photo that isn't a JPEG data URL", () => {
    const profile = sampleProfile();
    profile.basics.photo = "data:image/png;base64,iVBORw0KGgo=";

    expect(issuePaths(profileSchema, profile)).toEqual(["basics.photo"]);
  });

  test("rejects a photo over the size cap", () => {
    const profile = sampleProfile();
    profile.basics.photo = `data:image/jpeg;base64,${"A".repeat(PHOTO_MAX_LENGTH)}`;

    expect(issuePaths(profileSchema, profile)).toEqual(["basics.photo"]);
  });

  test("rejects a javascript: link", () => {
    const profile = sampleProfile();
    itemAt(profile.basics.links).url = "javascript:alert(1)";

    expect(issuePaths(profileSchema, profile)).toEqual(["basics.links.0.url"]);
  });

  test("rejects a project ID on a work item", () => {
    const profile = sampleProfile();
    itemAt(profile.work).id = "proj_a1b2c3d4";

    expect(issuePaths(profileSchema, profile)).toEqual(["work.0.id"]);
  });

  test("rejects a date that isn't YYYY or YYYY-MM", () => {
    const profile = sampleProfile();
    itemAt(profile.work).startDate = "March 2022";

    expect(issuePaths(profileSchema, profile)).toEqual(["work.0.startDate"]);
  });

  test("rejects an end date before the start date", () => {
    const profile = sampleProfile();
    itemAt(profile.work).endDate = "2021";

    expect(issuePaths(profileSchema, profile)).toEqual(["work.0.endDate"]);
  });

  test("rejects a blank highlight", () => {
    const profile = sampleProfile();
    itemAt(profile.work).highlights = [""];

    expect(issuePaths(profileSchema, profile)).toEqual(["work.0.highlights.0"]);
  });

  test("rejects an unknown field", () => {
    const profile = sampleProfile();
    Object.assign(itemAt(profile.work), { salary: "90k" });

    expect(issuePaths(profileSchema, profile)).toEqual(["work.0"]);
  });

  test("rejects an unknown project kind", () => {
    const profile = sampleProfile();
    Object.assign(itemAt(profile.projects), { kind: "hobby" });

    expect(issuePaths(profileSchema, profile)).toEqual(["projects.0.kind"]);
  });

  test("rejects a non-http repository URL", () => {
    const profile = sampleProfile();
    itemAt(profile.projects).repoUrl = "ftp://git.example.com/tidy-tabs";

    expect(issuePaths(profileSchema, profile)).toEqual(["projects.0.repoUrl"]);
  });

  test("rejects a language ID on a skill group", () => {
    const profile = sampleProfile();
    itemAt(profile.skills).id = "lang_c9d0e1f2";

    expect(issuePaths(profileSchema, profile)).toEqual(["skills.0.id"]);
  });

  test("rejects an ID used twice", () => {
    const profile = sampleProfile();
    profile.skills.push({ ...itemAt(profile.skills), group: "Tools" });

    expect(issuePaths(profileSchema, profile)).toEqual(["skills.1.id"]);
  });

  test.each([
    ["2021-03", "2021"],
    ["2021", "2021-02"],
    ["2021-03", "2021-03"],
  ])("accepts %s to %s as chronological", (startDate, endDate) => {
    const profile = sampleProfile();
    Object.assign(itemAt(profile.work), { startDate, endDate });

    expect(issuePaths(profileSchema, profile)).toEqual([]);
  });
});
