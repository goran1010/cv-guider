import type { FixturePersona } from "@cv-guider/core/testing/fixtures.ts";

export interface Example {
  persona: FixturePersona;
  label: string;
  about: string;
  // how many lines each section has in the small drawing of the CV
  sections: number[];
}

export const EXAMPLES: Example[] = [
  {
    persona: "first-developer-job",
    label: "First developer job",
    about:
      "Robin Hale runs shifts at a restaurant and learned to code with The Odin Project. Projects come first.",
    sections: [5, 2, 3, 1],
  },
  {
    persona: "self-taught-developer",
    label: "Self-taught developer",
    about:
      "Jordan Ellis went from customer support to frontend, and has an open-source tool that people use.",
    sections: [4, 4, 1, 2],
  },
  {
    persona: "graduate",
    label: "Graduate",
    about:
      "Sam Carter has a computer science degree and no paid work yet. Education and projects carry the CV.",
    sections: [3, 4, 1, 2],
  },
  {
    persona: "career-changer",
    label: "Career changer",
    about:
      "Milica Stojanović taught for eight years before moving into testing. The new job leads, and teaching still counts.",
    sections: [4, 2, 2, 3],
  },
];
