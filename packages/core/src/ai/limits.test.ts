import { describe, expect, it } from "vitest";
import { JOB_DESCRIPTION_MAX_LENGTH } from "../schemas/preferences.ts";
import { defaultPack } from "../default-pack/default-pack.ts";
import {
  fixtureAddedSource,
  FIXTURE_PERSONAS,
  fixtureWorkspace,
} from "../testing/fixtures.ts";
import { itemAt } from "../testing/samples.ts";
import {
  cvTextIssue,
  guidelinesIssue,
  inputIssue,
  type CvInput,
} from "./limits.ts";

function inputFor(persona: (typeof FIXTURE_PERSONAS)[number]): CvInput {
  const { profile, guidelines, drafts } = fixtureWorkspace(persona);
  return { profile, guidelines, preferences: itemAt(drafts).preferences };
}

describe("inputIssue", () => {
  it.each(FIXTURE_PERSONAS)(
    "finds none for %s, even with the longest job description",
    (persona) => {
      const input = inputFor(persona);
      input.preferences.jobDescription = "a".repeat(JOB_DESCRIPTION_MAX_LENGTH);

      expect(inputIssue("groq", input)).toBeNull();
    },
  );

  it("says what to shorten when Groq's free plan won't take it", () => {
    const input = inputFor("self-taught-developer");
    input.preferences.jobDescription = "a".repeat(20_000);

    expect(inputIssue("groq", input)).toMatchObject({
      limit: 6_000,
      largest: "jobDescription",
      message: expect.stringMatching(
        /^This CV's input is about [\d,]+00 tokens, and Groq's free plan takes about 6,000 at a time\. The job description takes up the most: shorten it\.$/,
      ) as string,
    });
  });

  it("names the profile when that's what's long", () => {
    const input = inputFor("self-taught-developer");
    itemAt(input.profile.work).highlights = ["a".repeat(20_000)];

    expect(inputIssue("groq", input)?.largest).toBe("profile");
  });

  it("doesn't count guidelines that are off", () => {
    const input = inputFor("self-taught-developer");
    const [first] = input.guidelines;
    if (!first) throw new Error("No guidelines");
    const long = { ...first, text: "a".repeat(20_000) };

    expect(
      inputIssue("groq", {
        ...input,
        guidelines: [{ ...long, enabled: false }],
      }),
    ).toBeNull();
    expect(
      inputIssue("groq", {
        ...input,
        guidelines: [{ ...long, enabled: true }],
      })?.largest,
    ).toBe("guidelines");
  });

  it("leaves Gemini alone, which takes far more", () => {
    const input = inputFor("self-taught-developer");
    input.preferences.jobDescription = "a".repeat(20_000);

    expect(inputIssue("gemini", input)).toBeNull();
  });
});

describe("guidelinesIssue", () => {
  function inputWith(added: number): CvInput {
    const input = inputFor("self-taught-developer");
    const { guidelines } = fixtureAddedSource("opposite");
    const [guideline] = guidelines;
    if (!guideline) throw new Error("No guidelines");
    return {
      ...input,
      guidelines: [
        ...defaultPack().guidelines,
        ...Array.from({ length: added }, () => guideline),
      ],
    };
  }

  it.each(FIXTURE_PERSONAS)("finds none for %s", (persona) => {
    expect(guidelinesIssue("groq", inputFor(persona))).toBeNull();
  });

  it("finds none for the default guidelines and some of one's own", () => {
    expect(guidelinesIssue("groq", inputWith(20))).toBeNull();
  });

  it("says how long a job description can still be", () => {
    expect(guidelinesIssue("groq", inputWith(55))).toMatch(
      /^With the guidelines that are on, Groq's free plan has room for a job description of about [\d,]+00 characters\. Many are longer\. Turn off/,
    );
  });

  it("says when there's no room at all", () => {
    expect(guidelinesIssue("groq", inputWith(100))).toMatch(
      /^The guidelines that are on and your info are more than Groq's/,
    );
  });

  it("doesn't blame the guidelines for a long profile", () => {
    const input = inputWith(0);
    itemAt(input.profile.work).highlights = ["a".repeat(20_000)];

    expect(guidelinesIssue("groq", input)).toBeNull();
  });

  it("leaves Gemini alone, which takes far more", () => {
    expect(guidelinesIssue("gemini", inputWith(100))).toBeNull();
  });
});

describe("cvTextIssue", () => {
  it("says when a CV is long for Groq's free plan", () => {
    expect(cvTextIssue("groq", "a".repeat(7_000))).toBeNull();
    expect(cvTextIssue("groq", "a".repeat(9_840))).toBe(
      "This CV has about 9,800 characters, and Groq's free plan takes about 7,000 at a time. Import it in parts, or use Gemini for this.",
    );
  });

  it("leaves Gemini alone", () => {
    expect(cvTextIssue("gemini", "a".repeat(15_000))).toBeNull();
  });
});
