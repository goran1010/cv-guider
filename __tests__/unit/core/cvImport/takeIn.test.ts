import { describe, expect, test } from "vitest";
import {
  profileSchema,
  type Profile,
} from "../../../../src/core/schemas/profile.ts";
import { itemAt, sampleProfile } from "../../../../src/core/testing/samples.ts";
import { emptyProfile } from "../../../../src/core/workspace.ts";
import {
  itemsInProfile,
  skillsToAdd,
  takeIn,
  type ImportChoice,
} from "../../../../src/core/cvImport/takeIn.ts";

const NOTHING: ImportChoice = {
  basics: new Set(),
  links: new Set(),
  itemIds: new Set(),
  notes: [],
};

const JOB: Profile["work"][number] = {
  id: "work_aaaaaaaa",
  organization: "Harrow Lane Pharmacy",
  role: "Dispenser",
  startDate: "2019-03",
  description: "",
  highlights: ["Prepared 250 orders a day."],
};

function allOf(found: Profile): ImportChoice {
  return {
    basics: new Set(["name", "headline", "email", "phone", "location"]),
    links: new Set(found.basics.links.map(({ url }) => url)),
    itemIds: new Set(
      [
        found.work,
        found.projects,
        found.education,
        found.certificates,
        found.awards,
        found.volunteer,
        found.languages,
        found.skills,
      ].flatMap((items) => items.map(({ id }) => id)),
    ),
    notes: [],
  };
}

describe("takeIn", () => {
  test("fills an empty profile with everything that's chosen", () => {
    const found = sampleProfile();
    const { photo, ...basics } = found.basics;

    const taken = takeIn(emptyProfile(), found, {
      ...allOf(found),
      notes: [found.notes],
    });

    expect(photo).toBeDefined();
    expect(taken).toEqual({ ...found, basics });
    expect(profileSchema.safeParse(taken).success).toBe(true);
  });

  test("changes nothing when nothing is chosen", () => {
    const profile = sampleProfile();
    const found = { ...emptyProfile(), work: [JOB], notes: "Likes tools." };

    expect(takeIn(profile, found, NOTHING)).toEqual(profile);
  });

  test("adds to what's there, and replaces only the basics that are chosen", () => {
    const profile = sampleProfile();
    const found: Profile = {
      ...emptyProfile(),
      basics: {
        name: "Somebody Else",
        email: "new@example.com",
        links: [
          { label: "One", url: "https://one.example.com" },
          { label: "Two", url: "https://two.example.com" },
        ],
      },
      work: [JOB],
    };

    const taken = takeIn(profile, found, {
      basics: new Set(["email", "phone"]),
      links: new Set(["https://two.example.com"]),
      itemIds: new Set([JOB.id]),
      notes: ["Plays the bass.", "References on request."],
    });

    expect(taken.basics).toEqual({
      ...profile.basics,
      email: "new@example.com",
      links: [...profile.basics.links, itemAt(found.basics.links, 1)],
    });
    expect(taken.work).toEqual([...profile.work, JOB]);
    expect(taken.notes).toBe(
      `${profile.notes}\n\nPlays the bass.\n\nReferences on request.`,
    );
    expect(taken.projects).toEqual(profile.projects);
  });

  test("puts skills with their group, without the ones that are there", () => {
    const profile: Profile = {
      ...emptyProfile(),
      skills: [
        { id: "skill_aaaaaaaa", group: "Tools", items: ["Git"] },
        { id: "skill_bbbbbbbb", group: "Frontend", items: ["React"] },
      ],
    };
    const found: Profile = {
      ...emptyProfile(),
      skills: [
        { id: "skill_cccccccc", group: "tools", items: ["git", "Docker"] },
        { id: "skill_dddddddd", group: "Web", items: ["react "] },
        { id: "skill_eeeeeeee", group: "Databases", items: ["SQLite"] },
      ],
    };

    expect(skillsToAdd(profile, found)).toEqual([
      { id: "skill_cccccccc", group: "tools", items: ["Docker"] },
      { id: "skill_eeeeeeee", group: "Databases", items: ["SQLite"] },
    ]);
    expect(takeIn(profile, found, allOf(found)).skills).toEqual([
      { id: "skill_aaaaaaaa", group: "Tools", items: ["Git", "Docker"] },
      { id: "skill_bbbbbbbb", group: "Frontend", items: ["React"] },
      { id: "skill_eeeeeeee", group: "Databases", items: ["SQLite"] },
    ]);
  });
});

describe("itemsInProfile", () => {
  test("knows an item by its name, however it's written", () => {
    const profile = { ...emptyProfile(), work: [JOB] };
    const found: Profile = {
      ...emptyProfile(),
      work: [
        {
          ...JOB,
          id: "work_bbbbbbbb",
          organization: "HARROW LANE  Pharmacy",
          startDate: "2020",
        },
        { ...JOB, id: "work_cccccccc", role: "Team lead" },
      ],
      volunteer: [{ ...JOB, id: "vol_dddddddd" }],
    };

    expect(itemsInProfile(profile, found)).toEqual(new Set(["work_bbbbbbbb"]));
  });

  test("knows every kind of item", () => {
    const profile = sampleProfile();
    const { basics, skills, notes, ...items } = profile;

    expect(itemsInProfile(profile, profile)).toEqual(
      new Set(Object.values(items).flatMap((list) => list.map(({ id }) => id))),
    );
    expect(itemsInProfile(emptyProfile(), profile).size).toBe(0);
  });
});
