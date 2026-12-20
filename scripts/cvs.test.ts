import { join } from "node:path";
import { findContactDetails, sourceWords } from "@cv-guider/core";
import { describe, expect, it } from "vitest";
import { readCvs } from "./cvs.ts";

const cvs = await readCvs(join(import.meta.dirname, "..", "fixtures", "cvs"));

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
    it("contains everything listed for it", () => {
      const { file, layout, text, ...listed } = cv;
      const inText = sourceWords(text);

      expect(listedTexts(listed).filter((value) => !inText.has(value))).toEqual(
        [],
      );
    });

    it("has the listed links, which a file can break over two lines", () => {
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

    it("has made-up contact details only", () => {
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
