import type { Profile } from "../schemas/profile.ts";

export function itemAt<T>(items: T[], index = 0): T {
  const item = items[index];
  if (item === undefined) throw new Error(`No item at index ${String(index)}`);
  return item;
}

export function sampleProfile(): Profile {
  return {
    basics: {
      name: "Alex Morgan",
      headline: "Accessible interfaces, shipped fast",
      email: "alex.morgan@example.com",
      phone: "+1 555 0100",
      location: "Riverside",
      links: [
        { label: "GitHub", url: "https://git.example.com/alex-morgan" },
        { label: "Portfolio", url: "https://alex-morgan.example.com" },
      ],
    },
    work: [
      {
        id: "work_a1b2c3d4",
        organization: "Lighthouse Studio",
        role: "Frontend developer",
        location: "Lakeside office",
        startDate: "2022-03",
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
        url: "https://tidytabs.example.com",
        repoUrl: "https://git.example.com/alex-morgan/tidy-tabs",
        startDate: "2021",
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
      },
    ],
    certificates: [
      {
        id: "cert_m3n4o5p6",
        name: "Accessibility Fundamentals",
        issuer: "Example Academy",
        date: "2023-05",
        url: "https://certs.example.com/alex-morgan",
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
        description: "Taught weekly coding sessions for teenagers.",
        highlights: [],
      },
    ],
    languages: [{ id: "lang_y5z6a7b8", language: "English", level: "Native" }],
    skills: [
      {
        id: "skill_c9d0e1f2",
        group: "Frontend",
        items: ["React", "TypeScript", "CSS"],
      },
    ],
    notes: "Prefers small product teams.",
  };
}
