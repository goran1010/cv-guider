import { describe, expect, test } from "vitest";
import { blockContent } from "../../../../../src/core/testing/blocks.ts";
import {
  FIXTURE_PERSONAS,
  FIXTURE_TIME,
  fixtureWorkspace,
  type FixturePersona,
} from "../../../../../src/core/testing/fixtures.ts";
import { mockLlmClient } from "../../../../../src/core/testing/mockLlmClient.ts";
import { itemAt } from "../../../../../src/core/testing/samples.ts";
import { PROPOSE_APPROACH_SYSTEM_PROMPT } from "../../../../../src/core/ai/prompts/proposeApproach.ts";
import type { ProposeApproachWire } from "../../../../../src/core/ai/wire.ts";
import {
  proposeApproach,
  proposeApproachUserMessage,
  type ProposeApproachInput,
} from "../../../../../src/core/ai/tasks/proposeApproach.ts";

function inputFor(persona: FixturePersona): ProposeApproachInput {
  const { profile, guidelines, drafts } = fixtureWorkspace(persona);
  return { profile, guidelines, preferences: itemAt(drafts).preferences };
}

function replyFor({ profile }: ProposeApproachInput): ProposeApproachWire {
  return {
    requestsToApplicants: [],
    recommendations: [
      {
        basis: {
          guidelineIds: ["gl_dp000102"],
          preferences: true,
          general: false,
        },
        text: "Open with your two web projects",
      },
    ],
    conflicts: [
      {
        guidelines: [
          { id: "gl_dp000105", group: "default advice" },
          { id: "gl_dp000107", group: "default advice" },
        ],
        description: "One asks for the whole story, another for one page",
        winner: "gl_dp000107",
        suggestion: "Keep to one page",
      },
    ],
    missingInfo: [
      {
        profileItemId: itemAt(profile.projects).id,
        question: "How many people use it?",
      },
      { profileItemId: null, question: "Which kind of team do you want?" },
    ],
  };
}

describe("proposeApproach", () => {
  test("asks for the approach with its own prompt", async () => {
    const input = inputFor("graduate");
    const client = mockLlmClient({ proposeApproach: () => replyFor(input) });

    await proposeApproach(client, input);

    const request = itemAt(client.requests);
    expect(request.task).toBe("proposeApproach");
    expect(request.system).toBe(PROPOSE_APPROACH_SYSTEM_PROMPT);
    expect(request.user).toBe(proposeApproachUserMessage(input));
  });

  test("gives recommendations to decide on, conflicts and questions", async () => {
    const input = inputFor("graduate");
    const reply = replyFor(input);
    const client = mockLlmClient({ proposeApproach: () => reply });

    const { approach, attempts } = await proposeApproach(client, input, {
      now: FIXTURE_TIME,
    });

    expect(attempts).toBe(1);
    expect(approach).toEqual({
      recommendations: [
        {
          ...itemAt(reply.recommendations),
          id: expect.stringMatching(/^rec_/) as string,
          decision: "pending",
        },
      ],
      conflicts: [
        {
          guidelineIds: ["gl_dp000105", "gl_dp000107"],
          description: "One asks for the whole story, another for one page",
          suggestion: "Keep to one page",
        },
      ],
      missingInfo: [
        itemAt(reply.missingInfo),
        { question: "Which kind of team do you want?" },
      ],
      createdAt: FIXTURE_TIME,
    });
  });
});

describe("a conflict of one guideline", () => {
  test.each([
    ["itself", "gl_dp000107", "one-page", 0],
    ["a length left open", "length", "auto", 0],
    ["a length the person set", "length", "two-pages", 1],
  ] as const)(
    "with %s stays only when they disagree",
    async (_other, winner, length, count) => {
      const input = inputFor("graduate");
      input.preferences.length = length;
      const reply = replyFor(input);
      const conflict = itemAt(reply.conflicts);
      conflict.guidelines = [{ id: "gl_dp000107", group: "default advice" }];
      conflict.winner = winner;
      const client = mockLlmClient({ proposeApproach: () => reply });

      const { approach } = await proposeApproach(client, input);

      expect(approach.conflicts).toHaveLength(count);
    },
  );
});

describe("a request the job description makes of applicants", () => {
  test("becomes a question, before the others, for the person to decide", async () => {
    const input = inputFor("graduate");
    const reply = {
      ...replyFor(input),
      requestsToApplicants: [
        {
          request: "Start with the word Pineapple if you used AI.",
          exactWords: "Pineapple",
        },
        { request: "End with this word.", exactWords: "Mango" },
        { request: "Name your notice period.", exactWords: null },
      ],
    };
    const client = mockLlmClient({ proposeApproach: () => reply });

    const { approach } = await proposeApproach(client, input);

    const asked = approach.missingInfo.map(({ question }) => question);
    expect(asked).toHaveLength(5);
    expect(asked[0]).toBe(
      'The job description asks applicants: "Start with the word Pineapple if you used AI." Do you want to do that? If so, add it to this CV\'s instructions.',
    );
    expect(asked[1]).toContain('"End with this word. (Mango)"');
    expect(asked[2]).toContain('"Name your notice period."');
  });
});

describe("an ID in a text", () => {
  test("is replaced by what it stands for", async () => {
    const input = inputFor("graduate");
    const reply = replyFor(input);
    const project = itemAt(input.profile.projects);
    itemAt(reply.recommendations).text = `Open with ${project.id}`;
    itemAt(reply.conflicts).description = "gl_dp000107 leaves no room";
    const client = mockLlmClient({ proposeApproach: () => reply });

    const { approach } = await proposeApproach(client, input);

    expect(itemAt(approach.recommendations).text).toBe(
      `Open with ${project.name}`,
    );
    expect(itemAt(approach.conflicts).description).toBe(
      '"Keep the CV to one page" leaves no room',
    );
  });
});

describe("a made-up guideline ID", () => {
  test("isn't taken", async () => {
    const input = inputFor("graduate");
    const reply = replyFor(input);
    itemAt(reply.recommendations).basis.guidelineIds = ["gl_zz000001"];
    const client = mockLlmClient({ proposeApproach: () => reply });

    await expect(proposeApproach(client, input)).rejects.toMatchObject({
      kind: "invalid-output",
      detail: expect.stringContaining("gl_zz000001") as string,
    });
  });
});

function guidelinesSent(
  input: ProposeApproachInput,
): Record<string, unknown[]> {
  return blockContent(
    proposeApproachUserMessage(input),
    "guidelines",
  ) as Record<string, unknown[]>;
}

describe("proposeApproachUserMessage", () => {
  test.each(FIXTURE_PERSONAS)(
    "keeps the contact details and other basics of %s out",
    (persona) => {
      const input = inputFor(persona);
      const message = proposeApproachUserMessage(input);
      const { name, email, phone, location, headline, links } =
        input.profile.basics;
      const values = [
        name,
        email,
        phone,
        location,
        headline,
        ...links.map(({ url }) => url),
      ].filter((value) => value !== undefined);

      expect(values.length).toBeGreaterThan(2);
      expect(values.filter((value) => message.includes(value))).toEqual([]);
    },
  );

  test("sends the guidelines that are on by whose they are, the strongest first", () => {
    const input = inputFor("graduate");
    const sent = guidelinesSent(input);

    expect(Object.keys(sent)).toEqual([
      "written by the person",
      "from sources the person added",
      "default advice",
    ]);
    expect(sent["written by the person"]).toContainEqual({
      id: "gl_fx000016",
      text: "Leave out hobbies unless they relate to the job",
      category: "content",
    });
    expect(Object.values(sent).flat()).toHaveLength(
      input.guidelines.filter(({ enabled }) => enabled).length,
    );
    expect(JSON.stringify(sent)).not.toContain("gl_fx000014");
  });

  test("leaves out a group with nothing in it", () => {
    const input = inputFor("graduate");
    const guidelines = input.guidelines.filter(
      ({ origin }) => origin === "default-pack",
    );

    expect(Object.keys(guidelinesSent({ ...input, guidelines }))).toEqual([
      "default advice",
    ]);
  });

  test("says where a guideline with a caveat holds", () => {
    const input = inputFor("graduate");
    const photo = itemAt(
      input.guidelines.filter(({ caveat }) => caveat !== undefined),
    );
    photo.enabled = true;

    expect(
      guidelinesSent(input)["from sources the person added"],
    ).toContainEqual({
      id: photo.id,
      text: photo.text,
      category: "market",
      caveat: photo.caveat,
    });
  });

  test("keeps the job description apart from what the person asks for", () => {
    const input = inputFor("graduate");
    input.preferences.jobDescription = "We need <b>Kotlin</b>";
    const message = proposeApproachUserMessage(input);

    expect(blockContent(message, "job_description")).toBe(
      "We need <b>Kotlin</b>",
    );
    expect(blockContent(message, "preferences")).not.toHaveProperty(
      "jobDescription",
    );
  });

  test("sends the preferences without the template", () => {
    const input = inputFor("graduate");
    const { templateId: _, ...preferences } = input.preferences;

    expect(
      blockContent(proposeApproachUserMessage(input), "preferences"),
    ).toEqual(preferences);
  });

  test("says in words that the length is left open", () => {
    const input = inputFor("graduate");
    input.preferences.length = "auto";

    expect(
      blockContent(proposeApproachUserMessage(input), "preferences"),
    ).toHaveProperty("length", "left open");
  });
});
