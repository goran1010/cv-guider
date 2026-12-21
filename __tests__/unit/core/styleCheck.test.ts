import { describe, expect, test } from "vitest";
import type { CvDraft } from "../../../src/core/schemas/draft.ts";
import type { Profile } from "../../../src/core/schemas/profile.ts";
import { styleCheck } from "../../../src/core/styleCheck.ts";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
} from "../../../src/core/testing/fixtures.ts";
import { itemAt } from "../../../src/core/testing/samples.ts";

function check(change: (draft: CvDraft, profile: Profile) => void) {
  const draft = fixtureDraft("self-taught-developer");
  const profile = fixtureProfile("self-taught-developer");
  change(draft, profile);
  return styleCheck(draft, profile);
}

const messages = (summary: string) =>
  check((draft) => {
    draft.summary = summary;
  }).map(({ message }) => message);

describe("styleCheck", () => {
  test.each(FIXTURE_PERSONAS)(
    "finds nothing in the %s fixture draft",
    (persona) => {
      expect(
        styleCheck(fixtureDraft(persona), fixtureProfile(persona)),
      ).toEqual([]);
    },
  );

  test("names stock phrases and unbacked qualifiers, once each", () => {
    expect(
      messages(
        "Passionate developer with a proven track record. Significantly cut page weight, and passionate about it.",
      ),
    ).toEqual([
      '"passionate" is on most CVs. Say what you did instead.',
      '"proven track record" is on most CVs. Say what you did instead.',
      `"significantly" isn't in your info. Keep it only if it's true, or say it with a fact.`,
    ]);
  });

  test("names purposes and effects tacked on to a fact", () => {
    expect(
      messages(
        "Built a search tool to improve response times, ensuring happy customers",
      ).map((message) => message.split(" isn't")[0]),
    ).toEqual(['"to improve"', '"ensuring"']);
  });

  test("names what makes a course or a project sound bigger than it was", () => {
    expect(
      messages(
        "Successfully completed a rigorous course and built user-focused apps that solve real-world problems",
      ).map((message) => message.split(" is")[0]),
    ).toEqual([
      '"user-focused"',
      '"real-world"',
      '"successfully"',
      '"rigorous"',
    ]);
  });

  test("leaves whole other words alone", () => {
    expect(
      messages("Improved stronghold, complexity and Playwright-driven tests"),
    ).toEqual([]);
  });

  test("points at the headline and at a bullet", () => {
    const warnings = check((draft) => {
      draft.headline = "Detail-oriented developer";
      const section = itemAt(draft.sections, 1);
      if (section.kind !== "work") throw new Error("Not the work section");
      itemAt(section.items).bullets = [
        "Rebuilt the widget",
        "Fixed critical bugs",
      ];
    });

    expect(warnings.map(({ kind, path }) => ({ kind, path }))).toEqual([
      { kind: "stock-phrase", path: ["headline"] },
      {
        kind: "qualifier",
        path: ["sections", 1, "items", 0, "bullets", 1],
      },
    ]);
  });

  test("accepts the person's own words, where they used them", () => {
    const warnings = check((draft, profile) => {
      const job = itemAt(profile.work);
      job.highlights = ["Fixed critical bugs before every release"];
      draft.summary = "Fixes critical bugs";
      draft.sections = [
        {
          kind: "work",
          items: [
            { profileItemId: job.id, bullets: ["Fixed critical bugs"] },
            {
              profileItemId: itemAt(profile.work, 1).id,
              bullets: ["Answered critical questions"],
            },
          ],
        },
      ];
    });

    expect(warnings.map(({ path }) => path)).toEqual([
      ["sections", 0, "items", 1, "bullets", 0],
    ]);
  });
});
