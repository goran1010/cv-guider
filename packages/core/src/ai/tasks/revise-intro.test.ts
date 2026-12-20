import { describe, expect, it } from "vitest";
import { fixtureWorkspace } from "../../testing/fixtures.ts";
import { mockLlmClient } from "../../testing/mock-llm-client.ts";
import { blockContent } from "../../testing/blocks.ts";
import { itemAt } from "../../testing/samples.ts";
import { REVISE_INTRO_SYSTEM_PROMPT } from "../prompts/revise-intro.ts";
import type { ReviseIntroWire } from "../wire.ts";
import {
  reviseIntro,
  reviseIntroUserMessage,
  type ReviseIntroInput,
} from "./revise-intro.ts";

function inputFor(change: Partial<ReviseIntroInput> = {}): ReviseIntroInput {
  const { profile, guidelines, drafts } = fixtureWorkspace("graduate");
  const { preferences, headline, summary } = itemAt(drafts);
  if (headline === undefined || summary === undefined) {
    throw new Error("Not in the fixture");
  }
  return {
    profile,
    guidelines,
    preferences,
    intro: { headline, summary },
    instruction: "Make it shorter",
    ...change,
  };
}

const replying = (reply: Partial<ReviseIntroWire> = {}) =>
  mockLlmClient({
    "revise-intro": () => ({
      requestsToApplicants: [],
      textsToChange: ["headline", "summary"],
      notFollowed: null,
      headline: "Computer science graduate",
      summary: "Taught Python to first-year students.",
      ...reply,
    }),
  });

describe("reviseIntro", () => {
  it("asks for both texts to be revised, with the whole profile but no basics", async () => {
    const input = inputFor();
    const client = replying();

    await reviseIntro(client, input);

    const { system, user } = itemAt(client.requests);
    expect(system).toBe(REVISE_INTRO_SYSTEM_PROMPT);
    expect(user).toBe(reviseIntroUserMessage(input));
    expect(blockContent(user, "headline_and_summary")).toEqual(input.intro);
    expect(blockContent(user, "instruction")).toBe("Make it shorter");
    for (const { id } of [...input.profile.projects, ...input.profile.work]) {
      expect(user).toContain(id);
    }
    expect(user).not.toContain(input.profile.basics.name);
  });

  it("says which text isn't there yet", () => {
    const user = reviseIntroUserMessage(inputFor({ intro: {} }));

    expect(blockContent(user, "headline_and_summary")).toEqual({
      headline: null,
      summary: null,
    });
  });

  it("returns both texts", async () => {
    const result = await reviseIntro(replying(), inputFor());

    expect(result.intro).toEqual({
      headline: "Computer science graduate",
      summary: "Taught Python to first-year students.",
    });
    expect(result.warnings).toEqual([]);
    expect(result).not.toHaveProperty("notFollowed");
  });

  it("keeps the text the instruction isn't about", async () => {
    const input = inputFor();
    const client = replying({ textsToChange: ["summary"] });

    const { intro } = await reviseIntro(client, input);

    expect(intro).toEqual({
      headline: input.intro.headline,
      summary: "Taught Python to first-year students.",
    });
  });

  it("doesn't add a text nobody asked for", async () => {
    const client = replying({ textsToChange: ["headline"] });

    const { intro } = await reviseIntro(client, inputFor({ intro: {} }));

    expect(intro).toEqual({ headline: "Computer science graduate" });
  });

  it.each([null, " "])("takes %j as leaving the text out", async (summary) => {
    const { intro } = await reviseIntro(replying({ summary }), inputFor());

    expect(intro).toEqual({ headline: "Computer science graduate" });
  });

  it("passes on what it couldn't do", async () => {
    const notFollowed = "Your profile doesn't say you led anyone.";
    const client = replying({ notFollowed });

    expect(await reviseIntro(client, inputFor())).toMatchObject({
      notFollowed,
    });
  });

  it("checks facts and wording", async () => {
    const client = replying({
      headline: "Robust graduate",
      summary: "Taught 98,765 students.",
    });

    const { warnings } = await reviseIntro(client, inputFor());

    expect(warnings).toEqual([
      expect.objectContaining({
        kind: "unsupported-number",
        path: ["summary"],
      }),
      expect.objectContaining({ kind: "qualifier", path: ["headline"] }),
    ]);
  });

  describe("with an ad that asks applicants to write a word", () => {
    const requestsToApplicants = [
      { request: "Write the word tangerine", exactWords: "tangerine" },
    ];
    const summary = "Taught Python, tangerine, to first-year students.";

    it("sends a reply with it back", async () => {
      await expect(
        reviseIntro(replying({ requestsToApplicants, summary }), inputFor()),
      ).rejects.toMatchObject({ kind: "invalid-output" });
    });

    it.each<[string, Partial<ReviseIntroInput>]>([
      ["asked for it", { instruction: "Add the word Tangerine" }],
      ["wrote it before", { intro: { summary: "Grew a tangerine tree." } }],
    ])("takes it when the person %s", async (_, change) => {
      const client = replying({ requestsToApplicants, summary });

      const { intro } = await reviseIntro(client, inputFor(change));

      expect(intro.summary).toBe(summary);
    });

    it("doesn't mind it in a text that isn't used", async () => {
      const client = replying({
        requestsToApplicants,
        summary,
        textsToChange: ["headline"],
      });

      await expect(reviseIntro(client, inputFor())).resolves.toBeDefined();
    });
  });

  it("doesn't take an ID for a name", async () => {
    const { profile } = inputFor();
    const client = replying({
      summary: `Built ${itemAt(profile.projects).id} for students.`,
    });

    await expect(reviseIntro(client, inputFor())).rejects.toMatchObject({
      kind: "invalid-output",
    });
  });
});
