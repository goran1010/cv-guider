import { describe, expect, test } from "vitest";
import { takeOutPersonalDetails } from "../../../../../src/core/cvImport/personalDetails.ts";
import { mockLlmClient } from "../../../../../src/core/testing/mockLlmClient.ts";
import { itemAt } from "../../../../../src/core/testing/samples.ts";
import { IMPORT_CV_SYSTEM_PROMPT } from "../../../../../src/core/ai/prompts/importCv.ts";
import type { ImportCvWire } from "../../../../../src/core/ai/wire.ts";
import { importCv } from "../../../../../src/core/ai/tasks/importCv.ts";

const CV = `Ada Westbrook
Leeds, UK | ada.westbrook@example.com | 07700 900143 | github.com/ada-westbrook
Date of birth: 12/05/1996

Projects
Notes, a notebook for <two> people. github.com/ada-westbrook/notes`;

const REPLY: ImportCvWire = {
  addressedToAi: [],
  headline: null,
  summary: [],
  work: [],
  projects: [
    {
      name: "Notes",
      role: null,
      dates: null,
      links: ["[link 1]"],
      technologies: [],
      description: [2],
      highlights: [],
    },
  ],
  education: [],
  certificates: [],
  awards: [],
  volunteer: [],
  languages: [],
  skills: [],
};

describe("importCv", () => {
  test("sends the numbered text without saying whose it is", async () => {
    const client = mockLlmClient({ importCv: () => REPLY });

    await importCv(client, takeOutPersonalDetails(CV));

    const { system, user } = itemAt(client.requests);
    expect(system).toBe(IMPORT_CV_SYSTEM_PROMPT);
    expect(user).toBe(
      [
        "Sort this CV into the form.",
        "",
        "<cv>",
        "1| Projects",
        "2| Notes, a notebook for \u2039two> people. [link 1]",
        "</cv>",
      ].join("\n"),
    );
    expect(system + user).not.toMatch(/ada|westbrook|900143|leeds, uk|1996/i);
  });

  test("returns the profile with the app's basics and the person's own words", async () => {
    const result = await importCv(
      mockLlmClient({ importCv: () => REPLY }),
      takeOutPersonalDetails(CV),
    );

    expect(result).toMatchObject({
      profile: {
        basics: {
          name: "Ada Westbrook",
          email: "ada.westbrook@example.com",
          location: "Leeds, UK",
          links: [{ label: "GitHub", url: "https://github.com/ada-westbrook" }],
        },
        projects: [
          {
            name: "Notes",
            repoUrl: "https://github.com/ada-westbrook/notes",
            description:
              "A notebook for <two> people. github.com/ada-westbrook/notes",
          },
        ],
      },
      leftOver: [],
      notInText: [],
      attempts: 1,
    });
  });

  test("passes on the signal that stops it", async () => {
    const client = mockLlmClient({ importCv: () => REPLY });
    const { signal } = new AbortController();

    await importCv(client, takeOutPersonalDetails(CV), { signal });

    expect(itemAt(client.requests).signal).toBe(signal);
  });
});
