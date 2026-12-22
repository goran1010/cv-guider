import type {
  AnalyzeResourceWire,
  GenerateWire,
  ImportCvWire,
  ProposeApproachWire,
} from "../ai/wire.ts";
import { takeOutPersonalDetails } from "../cvImport/personalDetails.ts";
import { numberPieces } from "../cvImport/pieces.ts";
import type { CvApproach } from "../schemas/approach.ts";
import type { CvDraft } from "../schemas/draft.ts";
import type { Guideline } from "../schemas/guideline.ts";
import type { CvPreferences } from "../schemas/preferences.ts";
import type { Profile } from "../schemas/profile.ts";
import type { Resource } from "../schemas/resource.ts";
import type { Workspace } from "../schemas/workspace.ts";

const SAMPLE_TIME = "2026-12-15T10:00:00.000Z";

// a generated 16 x 16 gradient, never a real photo
const SAMPLE_PHOTO =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDOtrPpxWtbWfTirFtZ9OK17az6cV018SZZXi9j/9k=";

function itemAt<T>(items: T[], index = 0): T {
  const item = items[index];
  if (item === undefined) throw new Error(`No item at index ${String(index)}`);
  return item;
}

function sampleProfile(): Profile {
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
      photo: SAMPLE_PHOTO,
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

function sampleResources(): Resource[] {
  return [
    {
      id: "res_a1b2c3d4",
      kind: "url",
      origin: "default-pack",
      title: "Getting Your Résumé Read",
      author: "Joel Spolsky",
      published: "2004-01-26",
      url: "https://www.joelonsoftware.com/2004/01/26/getting-your-resume-read/",
      summary: "Write like a person, not a list of jobs and technologies.",
      ignored: [
        { advice: "Cover letter tips", reason: "About applying, not the CV" },
      ],
      status: "analyzed",
      addedAt: SAMPLE_TIME,
      analyzedAt: SAMPLE_TIME,
    },
    {
      id: "res_e5f6g7h8",
      kind: "note",
      origin: "user",
      title: "My own rule",
      content: "Lead every bullet with what changed for users.",
      status: "pending",
      addedAt: SAMPLE_TIME,
    },
    {
      id: "res_i9j0k1l2",
      kind: "file",
      origin: "user",
      title: "Career centre handout",
      fileName: "cv-tips.pdf",
      content: "Keep it to one page unless you have ten years of experience.",
      status: "failed",
      error: "The provider's daily limit was reached",
      addedAt: SAMPLE_TIME,
    },
  ];
}

function sampleGuidelines(): Guideline[] {
  return [
    {
      id: "gl_a1b2c3d4",
      text: "Write in a human voice instead of listing jobs and technologies",
      category: "wording",
      origin: "default-pack",
      resourceId: "res_a1b2c3d4",
      quote: "come across as a human being",
      enabled: true,
    },
    {
      id: "gl_e5f6g7h8",
      text: "Lead every bullet with what changed for users",
      category: "content",
      origin: "user",
      resourceId: "res_e5f6g7h8",
      enabled: true,
    },
    {
      id: "gl_i9j0k1l2",
      text: "Keep the CV to one page early in a career",
      category: "length",
      origin: "extracted",
      resourceId: "res_i9j0k1l2",
      caveat: "Market-specific: some countries expect two pages",
      enabled: false,
    },
  ];
}

function samplePreferences(): CvPreferences {
  return {
    targetRole: "Frontend developer",
    language: "en",
    length: "one-page",
    templateId: "classic",
  };
}

function sampleApproach(): CvApproach {
  return {
    recommendations: [
      {
        id: "rec_a1b2c3d4",
        text: "Open with the open source extension, then the dashboard work",
        basis: {
          guidelineIds: ["gl_a1b2c3d4"],
          preferences: true,
          general: false,
        },
        decision: "accepted",
      },
      {
        id: "rec_e5f6g7h8",
        text: "Drop the volunteer section to stay on one page",
        basis: { guidelineIds: [], preferences: true, general: true },
        decision: "rejected",
      },
    ],
    conflicts: [],
    missingInfo: [
      {
        question: "How many users does the dashboard serve?",
        profileItemId: "work_a1b2c3d4",
      },
    ],
    createdAt: SAMPLE_TIME,
  };
}

function sampleDraft(): CvDraft {
  return {
    id: "draft_a1b2c3d4",
    name: "Frontend roles",
    preferences: samplePreferences(),
    approach: sampleApproach(),
    createdAt: SAMPLE_TIME,
    updatedAt: SAMPLE_TIME,
    headline: "Frontend developer who ships accessible dashboards",
    summary:
      "Builds fast, accessible interfaces and maintains an open source extension.",
    sections: [
      {
        kind: "projects",
        title: "Open source",
        items: [
          {
            profileItemId: "proj_e5f6g7h8",
            bullets: ["Grew Tidy Tabs to 400 weekly users"],
          },
        ],
      },
      {
        kind: "work",
        items: [
          {
            profileItemId: "work_a1b2c3d4",
            bullets: ["Cut dashboard load time from 4 s to 1.5 s"],
          },
        ],
      },
      {
        kind: "education",
        items: [{ profileItemId: "edu_i9j0k1l2", bullets: [] }],
      },
      {
        kind: "skills",
        groups: [
          { profileItemId: "skill_c9d0e1f2", items: ["React", "TypeScript"] },
        ],
      },
      { kind: "languages", items: [{ profileItemId: "lang_y5z6a7b8" }] },
    ],
  };
}

function sampleWorkspace(): Workspace {
  return {
    schemaVersion: 1,
    profile: sampleProfile(),
    resources: sampleResources(),
    guidelines: sampleGuidelines(),
    drafts: [sampleDraft()],
    updatedAt: SAMPLE_TIME,
  };
}

function sampleAnalyzeResourceWire(): AnalyzeResourceWire {
  return {
    aboutTheCv: [
      {
        sentence:
          "The best way to get your resume read: come across as a human being",
        advice: "Write in a human voice",
      },
    ],
    guidelines: [
      {
        quote: "come across as a human being",
        text: "Write in a human voice instead of listing jobs and technologies",
        category: "wording",
        caveat: null,
        mayBeOutOfDate: false,
      },
      {
        quote: null,
        text: "Keep the CV to one page early in a career",
        category: "length",
        caveat: "Market-specific: some countries expect two pages",
        mayBeOutOfDate: false,
      },
    ],
    ignored: [
      { advice: "Cover letter tips", reason: "About applying, not the CV" },
    ],
    summary: "Write like a person, not a list of jobs and technologies.",
  };
}

function sampleProposeApproachWire(): ProposeApproachWire {
  return {
    requestsToApplicants: [],
    recommendations: [
      {
        basis: {
          guidelineIds: ["gl_a1b2c3d4"],
          preferences: true,
          general: false,
        },
        text: "Open with the open source extension, then the dashboard work",
      },
    ],
    conflicts: [
      {
        guidelines: [
          { id: "gl_e5f6g7h8", group: "written by the person" },
          { id: "gl_i9j0k1l2", group: "default advice" },
        ],
        description:
          "One guideline wants detail in every bullet, another a single page",
        winner: "gl_e5f6g7h8",
        suggestion: "Keep two bullets per job",
      },
    ],
    missingInfo: [
      {
        profileItemId: "work_a1b2c3d4",
        question: "How many users does the dashboard serve?",
      },
      { profileItemId: null, question: "Are you open to relocating?" },
    ],
  };
}

function sampleGenerateWire(): GenerateWire {
  return {
    requestsToApplicants: [],
    sections: [
      {
        kind: "projects",
        title: "Open source",
        items: [
          {
            profileItemId: "proj_e5f6g7h8",
            bullets: ["Grew Tidy Tabs to 400 weekly users"],
            skillNames: [],
          },
        ],
      },
      {
        kind: "work",
        title: null,
        items: [
          {
            profileItemId: "work_a1b2c3d4",
            bullets: ["Cut dashboard load time from 4 s to 1.5 s"],
            skillNames: [],
          },
        ],
      },
      {
        kind: "skills",
        title: null,
        items: [
          {
            profileItemId: "skill_c9d0e1f2",
            bullets: [],
            skillNames: ["React", "TypeScript"],
          },
        ],
      },
      {
        kind: "languages",
        title: null,
        items: [
          { profileItemId: "lang_y5z6a7b8", bullets: [], skillNames: [] },
        ],
      },
    ],
    headline: "Frontend developer who ships accessible dashboards",
    summary: null,
  };
}

const SAMPLE_CV = `Ada Westbrook
Junior Web Developer
Leeds, UK | ada.westbrook@example.com | 07700 900143
https://github.example.com/ada-westbrook

Former dispenser who learned to code in the evenings.

Projects
Stock Nudge Feb 2026 - present
Tells a small pharmacy what runs out this week.
https://stock-nudge.example.com
Used every morning by 3 dispensers

Experience
Dispenser, Harrow Lane Pharmacy Mar 2019 - Jan 2026
Trained 5 new starters
Weekend work at the market hall

Skills
Frontend: TypeScript, React
I speak French
`;

// what the AI makes of SAMPLE_CV, with a skill that isn't in it
function sampleImportCvWire(): ImportCvWire {
  const { pieces } = numberPieces(takeOutPersonalDetails(SAMPLE_CV).text);
  function piece(start: string): number {
    return pieces.findIndex((text) => text.startsWith(start)) + 1;
  }
  return {
    addressedToAi: [],
    headline: "Junior Web Developer",
    summary: [piece("Former dispenser")],
    work: [
      {
        organization: "Harrow Lane Pharmacy",
        role: "Dispenser",
        location: null,
        dates: "Mar 2019 - Jan 2026",
        description: [],
        highlights: [[piece("Trained 5")]],
      },
    ],
    projects: [
      {
        name: "Stock Nudge",
        role: null,
        dates: "Feb 2026 - present",
        links: ["[link 1]"],
        technologies: [],
        description: [piece("Tells a small pharmacy")],
        highlights: [[piece("Used every morning")]],
      },
    ],
    education: [],
    certificates: [],
    awards: [],
    volunteer: [],
    languages: [{ language: "French", level: null }],
    skills: [{ group: "Frontend", items: ["TypeScript", "React", "Vue"] }],
  };
}

export {
  itemAt,
  SAMPLE_CV,
  SAMPLE_PHOTO,
  SAMPLE_TIME,
  sampleAnalyzeResourceWire,
  sampleApproach,
  sampleDraft,
  sampleGenerateWire,
  sampleGuidelines,
  sampleImportCvWire,
  samplePreferences,
  sampleProfile,
  sampleProposeApproachWire,
  sampleResources,
  sampleWorkspace,
};
