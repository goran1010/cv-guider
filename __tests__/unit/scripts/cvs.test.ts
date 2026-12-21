import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  emptyProfile,
  findContactDetails,
  sourceWords,
  takeOutPersonalDetails,
  type Profile,
} from "../../../src/core/index.ts";
import { readCvs, scoreCv } from "../../../scripts/cvs.ts";

const cvs = await readCvs(
  join(import.meta.dirname, "..", "..", "..", "fixtures", "cvs"),
);

const YEAR = /^\d{4}(?=-|$)/;

// every value of a list entry, with dates cut down to the year, since a CV writes the
// month in its own way; links are compared apart
function listedTexts(value: unknown): string[] {
  if (typeof value === "string") return [YEAR.exec(value)?.[0] ?? value];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value)
    .filter(([key]) => key !== "links")
    .flatMap(([, entry]) => listedTexts(entry));
}

describe.each(cvs.map((cv) => [cv.file, cv] as const))(
  "the made-up CV %s",
  (_, cv) => {
    test("contains everything listed for it", () => {
      const { file, layout, text, ...listed } = cv;
      const inText = sourceWords(text);

      expect(listedTexts(listed).filter((value) => !inText.has(value))).toEqual(
        [],
      );
    });

    test("has the listed links, which a file can break over two lines", () => {
      const links = [
        ...cv.contact.links,
        ...cv.projects.flatMap((project) => project.links),
      ];
      const unbroken = cv.text.replaceAll("-\n", "-");

      expect(
        links.filter(
          (link) =>
            !unbroken.includes(
              link.replace(/^https:\/\//, "").replace(/\/$/, ""),
            ),
        ),
      ).toEqual([]);
    });

    test("has made-up contact details only", () => {
      const { emails, phoneNumbers } = findContactDetails(cv.text);

      expect({ emails, phoneNumbers }).toEqual({
        emails: cv.contact.emails,
        phoneNumbers: cv.contact.phoneNumbers,
      });
      expect(emails.every((email) => email.endsWith("@example.com"))).toBe(
        true,
      );
    });
  },
);

describe.each(cvs.map((cv) => [cv.file, cv] as const))(
  "what the app takes out of %s by itself",
  (_, { contact, text, leaveOut }) => {
    const { basics, text: sent } = takeOutPersonalDetails(text);

    test("is who the person is", () => {
      expect(basics).toMatchObject({
        name: contact.name,
        email: contact.emails[0],
        phone: contact.phoneNumbers[0],
      });
      expect(basics.location).toBe(contact.location);
      expect(basics.links.map(({ url }) => url)).toEqual(contact.links);
    });

    test("isn't sent", () => {
      const found = sourceWords(sent);
      const personal = leaveOut.filter((value) => /\d|Belgian/.test(value));

      expect(
        [
          contact.name,
          ...contact.emails,
          ...contact.phoneNumbers,
          ...contact.links,
          ...personal,
        ].filter((value) => found.has(value)),
      ).toEqual([]);
    });
  },
);

describe("scoreCv", () => {
  const cv = cvs.find(({ file }) => file === "two-column.txt");
  const perfect = {
    ...emptyProfile(),
    work: cv?.work.map((item) => ({
      ...item,
      startDate: item.startDate ?? "",
      description: item.says.join(". "),
      highlights: [],
    })),
    education: cv?.education,
    awards: cv?.awards,
    volunteer: cv?.volunteer.map((item) => ({
      ...item,
      description: "",
      highlights: item.says,
    })),
    languages: cv?.languages,
    skills: [{ group: "Skills", items: cv?.skills }],
  } as unknown as Profile;

  test("finds every listed fact in a profile that has them all", () => {
    expect(cv && scoreCv(cv, { profile: perfect })).toMatchObject({
      missed: [],
      unlisted: [],
      said: [],
    });
  });

  test("tells a wrong, a missing and an unlisted one apart", () => {
    const [first, ...others] = perfect.work;
    const profile = {
      ...perfect,
      work: [{ ...first, endDate: "2024" }, ...others],
      languages: perfect.languages.slice(1),
      awards: [...perfect.awards, { id: "", title: "Best in Show" }],
    } as Profile;

    expect(cv && scoreCv(cv, { profile })).toMatchObject({
      missed: [
        "languages, English: language English",
        "languages, English: level native",
      ],
      unlisted: ["awards: Best in Show"],
    });
  });
});
