import { describe, expect, it } from "vitest";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
} from "../testing/fixtures.ts";
import { SAMPLE_PHOTO } from "../testing/samples.ts";
import { CV_JSON_FORMAT, cvToJson } from "./json.ts";
import { cvToMarkdown, escapeMarkdown } from "./markdown.ts";
import { mergeCv, type CvDocument } from "./merge.ts";
import { cvToText } from "./text.ts";

function fixtureCv(persona: (typeof FIXTURE_PERSONAS)[number]) {
  return mergeCv(fixtureDraft(persona), fixtureProfile(persona));
}

const TRICKY: CvDocument = {
  language: "en",
  name: "Ana *Star* <b>Kovač</b>",
  headline: "# Not a heading",
  contact: {
    email: "ana@example.com",
    links: [{ label: "Site [1]", url: "https://example.com/a b" }],
  },
  summary: "First line\ncontinues.\n\nSecond paragraph with `code`.",
  sections: [
    {
      kind: "work",
      title: "Experience",
      entries: [
        {
          id: "work_aaaaaaaa",
          title: "C# developer",
          subtitle: "R&D_Lab",
          period: "2020 - 2021",
          startDate: "2020",
          endDate: "2021",
          links: [],
          technologies: [],
          bullets: ["- dash first", "1. numbered first", "Two\nlines"],
        },
      ],
    },
  ],
};

describe("cvToMarkdown", () => {
  it.each(FIXTURE_PERSONAS)("writes the %s CV", async (persona) => {
    await expect(cvToMarkdown(fixtureCv(persona))).toMatchFileSnapshot(
      `__snapshots__/${persona}.md`,
    );
  });

  it("escapes text that would become formatting, links or HTML", () => {
    const markdown = cvToMarkdown(TRICKY);

    expect(markdown).toContain("# Ana \\*Star\\* \\<b\\>Kovač\\</b\\>\n");
    expect(markdown).toContain("\n\\# Not a heading\n");
    expect(markdown).toContain("[Site \\[1\\]](<https://example.com/a%20b>)");
    expect(markdown).toContain("### C# developer, R&D\\_Lab");
    expect(markdown).toContain("- \\- dash first");
    expect(markdown).toContain("- 1\\. numbered first");
    expect(markdown).toContain("- Two lines");
    expect(markdown).toContain(
      "First line continues.\n\nSecond paragraph with \\`code\\`.",
    );
  });

  it.each(["- x", "+ x", "> x", "## x", "3) x"])(
    "keeps %j from opening a block",
    (text) => {
      expect(escapeMarkdown(text)).toMatch(/^\S*\\/);
    },
  );
});

describe("cvToText", () => {
  it.each(FIXTURE_PERSONAS)("writes the %s CV", async (persona) => {
    await expect(cvToText(fixtureCv(persona))).toMatchFileSnapshot(
      `__snapshots__/${persona}.txt`,
    );
  });

  it("keeps the text as typed, one line per field", () => {
    const text = cvToText(TRICKY);

    expect(text).toContain("Ana *Star* <b>Kovač</b>\n# Not a heading\n");
    expect(text).toContain("Site [1]: https://example.com/a b");
    expect(text).toContain("- Two lines");
    expect(text).toContain("\nEXPERIENCE\n");
  });
});

describe("every text format", () => {
  it.each([
    ["Markdown", cvToMarkdown],
    ["plain text", cvToText],
    ["JSON", cvToJson],
  ])("leaves out the photo in %s", (_format, write) => {
    const written = write({ ...fixtureCv("graduate"), photo: SAMPLE_PHOTO });

    expect(written).toBe(write(fixtureCv("graduate")));
  });
});

describe("cvToJson", () => {
  it("writes the merged CV with its format and version", () => {
    const cv = fixtureCv("graduate");

    expect(JSON.parse(cvToJson(cv))).toEqual({
      format: CV_JSON_FORMAT,
      version: 1,
      ...cv,
    });
  });
});
