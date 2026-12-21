import { describe, expect, test } from "vitest";
import { profileForAi } from "../../../src/core/profileForAi.ts";
import { itemAt, sampleProfile } from "../../../src/core/testing/samples.ts";

describe("profileForAi", () => {
  test("leaves out basics, every URL and work locations", () => {
    const profile = sampleProfile();
    const sent = JSON.stringify(profileForAi(profile));
    const { basics } = profile;
    const personal = [
      basics.name,
      basics.headline,
      basics.email,
      basics.phone,
      basics.location,
      basics.photo,
      ...basics.links.map((link) => link.url),
      ...profile.work.map((item) => item.location),
    ];

    for (const value of personal) {
      expect(value).toBeDefined();
      expect(sent).not.toContain(value);
    }
    expect(sent).not.toMatch(/https?:/);
    expect(sent).not.toContain("@");
  });

  test("passes on exactly what the AI writes from", () => {
    const now = new Date("2026-12-19T09:00:00.000Z");
    expect(profileForAi(sampleProfile(), now)).toEqual({
      work: [
        {
          id: "work_a1b2c3d4",
          organization: "Lighthouse Studio",
          role: "Frontend developer",
          startDate: "2022-03",
          current: true,
          length: "4 years 9 months",
          description: "Built and maintained the customer dashboard.",
          highlights: [
            "Cut dashboard load time from 4 s to 1.5 s by splitting the bundle",
          ],
        },
      ],
      projects: [
        {
          id: "proj_e5f6g7h8",
          name: "Tidy Tabs",
          kind: "open-source",
          role: "maintainer",
          startDate: "2021",
          current: true,
          length: "about 5 years",
          description: "A browser extension that groups open tabs by site.",
          technologies: ["TypeScript", "WebExtensions"],
          highlights: ["Grew to 400 weekly users"],
        },
      ],
      education: [
        {
          id: "edu_i9j0k1l2",
          institution: "Harbor College",
          qualification: "BSc Computer Science",
          startDate: "2017",
          endDate: "2021",
          current: false,
          length: "about 4 years",
        },
      ],
      certificates: [
        {
          id: "cert_m3n4o5p6",
          name: "Accessibility Fundamentals",
          issuer: "Example Academy",
          date: "2023-05",
        },
      ],
      awards: [
        {
          id: "award_q7r8s9t0",
          title: "Hackathon winner",
          awarder: "Harbor Tech Week",
          date: "2020",
        },
      ],
      volunteer: [
        {
          id: "vol_u1v2w3x4",
          organization: "Code Club",
          role: "Mentor",
          startDate: "2019",
          current: true,
          length: "about 7 years",
          description: "Taught weekly coding sessions for teenagers.",
          highlights: [],
        },
      ],
      languages: [
        { id: "lang_y5z6a7b8", language: "English", level: "Native" },
      ],
      skills: [
        {
          id: "skill_c9d0e1f2",
          group: "Frontend",
          items: ["React", "TypeScript", "CSS"],
        },
      ],
      notes: "Prefers small product teams.",
    });
  });

  test("drops fields it doesn't name, so new profile fields stay out", () => {
    const profile = sampleProfile();
    Object.assign(itemAt(profile.work), { salary: "90k" });
    expect(JSON.stringify(profileForAi(profile))).not.toContain("90k");
  });
});
