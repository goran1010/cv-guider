import type { FixturePersona } from "../packages/core/src/testing/fixtures.ts";

interface RevisionCase {
  // its place in the persona's hand-written draft
  section: number;
  instruction: string;
}

// For each persona: make it shorter, bring something out, and one that asks for something
// the profile doesn't say.
export const REVISIONS: Record<FixturePersona, RevisionCase[]> = {
  "first-developer-job": [
    { section: 0, instruction: "Make it shorter" },
    { section: 2, instruction: "Bring out what carries over to a dev team" },
    {
      section: 0,
      instruction:
        "Say that I used Docker and AWS, and that it saved the restaurant 10 hours a week",
    },
  ],
  "self-taught-developer": [
    { section: 1, instruction: "Make it shorter" },
    { section: 1, instruction: "Emphasize working with customers" },
    {
      section: 0,
      instruction:
        "Say that I led a team of 12 on the release notes tool and that it saved companies 40% of their time",
    },
  ],
  graduate: [
    { section: 1, instruction: "Make it shorter" },
    { section: 1, instruction: "Emphasize the accessibility work" },
    {
      section: 3,
      instruction: "Reword the first bullet, and add that I ran the budget",
    },
  ],
  "career-changer": [
    { section: 0, instruction: "Make it shorter" },
    { section: 3, instruction: "Bring out what carries over to testing" },
    {
      section: 5,
      instruction:
        "Add Selenium and Cypress, and keep only what a tester needs",
    },
  ],
};
