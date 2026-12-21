// @vitest-environment node
import { pdf } from "@react-pdf/renderer";
import { OPS, getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, test } from "vitest";
import { mergeCv, type CvDocument } from "../../../../src/core/index.ts";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
} from "../../../../src/core/testing/fixtures.ts";
import { SAMPLE_PHOTO } from "../../../../src/core/testing/samples.ts";
import { CvPdf } from "../../../../src/components/CvPdf/CvPdf.tsx";
import { registerFonts } from "../../../../src/components/CvPdf/utils/fonts.ts";
import { pdfPageCount } from "../../../../src/components/CvPdf/utils/pageCount.ts";

function fontPath(file: string): string {
  return decodeURIComponent(
    new URL(`../../../../src/components/CvPdf/fonts/${file}`, import.meta.url)
      .pathname,
  );
}

beforeAll(() => {
  registerFonts({
    regular: fontPath("Carlito-Regular.ttf"),
    bold: fontPath("Carlito-Bold.ttf"),
  });
});

function squeeze(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

// the text a PDF reader or an applicant tracking system gets out of the file
async function readPdf(cv: CvDocument) {
  const blob = await pdf(<CvPdf cv={cv} />).toBlob();
  const document = await getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
  }).promise;
  let text = "";
  const links: string[] = [];
  const pageLines: string[][] = [];
  let images = 0;
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number);
    const { fnArray } = await page.getOperatorList();
    images += fnArray.filter((op) => op === OPS.paintImageXObject).length;
    const content = await page.getTextContent();
    let pageText = "";
    for (const item of content.items) {
      if ("str" in item) pageText += item.str + (item.hasEOL ? "\n" : "");
    }
    text += pageText;
    pageLines.push(
      pageText
        .split("\n")
        .map(squeeze)
        .filter((line) => line !== ""),
    );
    for (const annotation of (await page.getAnnotations()) as {
      url?: string;
    }[]) {
      if (annotation.url !== undefined) links.push(annotation.url);
    }
  }
  const { info } = (await document.getMetadata()) as {
    info: Record<string, unknown>;
  };
  expect(await pdfPageCount(blob)).toBe(document.numPages);
  return {
    text: squeeze(text),
    links,
    info,
    pages: document.numPages,
    pageLines,
    images,
  };
}

function factsOf(cv: CvDocument): string[] {
  return [
    cv.name.toUpperCase(),
    ...(cv.headline === undefined ? [] : [cv.headline.toUpperCase()]),
    ...(cv.summary === undefined ? [] : [cv.summary]),
    ...cv.sections.flatMap((section) => [
      section.title.toUpperCase(),
      ...(section.kind === "skills"
        ? section.groups.flatMap(({ name, skills }) => [name, ...skills])
        : section.kind === "languages"
          ? section.languages.map(
              ({ language, level }) => `${language}: ${level}`,
            )
          : section.entries.flatMap((entry) => [
              entry.title,
              entry.subtitle ?? "",
              entry.period ?? "",
              ...entry.bullets,
            ])),
    ]),
  ]
    .map(squeeze)
    .filter((fact) => fact !== "");
}

describe("CvPdf", () => {
  test.each(FIXTURE_PERSONAS)(
    "writes every fact of the %s CV as text a reader can extract",
    async (persona) => {
      const cv = mergeCv(fixtureDraft(persona), fixtureProfile(persona));

      const { text, links, info, pages } = await readPdf(cv);

      expect(pages).toBe(1);
      expect(factsOf(cv).filter((fact) => !text.includes(fact))).toEqual([]);
      // readers normalize a bare domain to end in "/", as browsers do
      for (const { url } of cv.contact.links) {
        expect(links).toContain(new URL(url).href);
      }
      expect(info).toMatchObject({
        Title: `${cv.name} - CV`,
        Author: cv.name,
        Creator: "CVGuider",
      });
    },
    30_000,
  );

  // cspell:disable
  test("keeps Serbian Latin diacritics and Cyrillic", async () => {
    const cv: CvDocument = {
      language: "en",
      name: "Đorđe Šćepanović",
      headline: "Inženjer za testiranje",
      contact: { location: "Čačak, Srbija", links: [] },
      summary:
        "Ради у Београду и Нишу. Čačak, Đakovo, Šabac, Žabljak, Ćuprija.",
      sections: [
        {
          kind: "work",
          title: "Experience",
          entries: [
            {
              id: "work_sr000001",
              title: "Тестер",
              subtitle: "Ђурђевак д.о.о.",
              period: "2024 - Present",
              links: [],
              technologies: [],
              bullets: ["Написао 180 аутоматских тестова", "čćđšž ČĆĐŠŽ"],
            },
          ],
        },
      ],
    };

    const { text } = await readPdf(cv);

    expect(factsOf(cv).filter((fact) => !text.includes(fact))).toEqual([]);
    expect(text).toContain("ĐORĐE ŠĆEPANOVIĆ");
    expect(text).toContain("Čačak, Srbija");
  }, 30_000);
  // cspell:enable

  test("links only web addresses and prints anything else as text", async () => {
    const cv: CvDocument = {
      language: "en",
      name: "Alex Morgan",
      contact: {
        email: "alex@example.com",
        links: [
          { label: "Portfolio", url: "https://alex.example.com/" },
          { label: "Odd", url: "javascript:alert(1)" },
        ],
      },
      sections: [],
    };

    const { text, links } = await readPdf(cv);

    expect(links).toEqual([
      "mailto:alex@example.com",
      "https://alex.example.com/",
    ]);
    expect(text).toContain("alex.example.com");
    expect(text).toContain("javascript:alert(1)");
  }, 30_000);

  test("shows the employer beside the role, and a project's address in full", async () => {
    const cv = mergeCv(
      fixtureDraft("self-taught-developer"),
      fixtureProfile("self-taught-developer"),
    );

    const { text, pageLines } = await readPdf(cv);

    expect(pageLines.flat()).toContainEqual(
      expect.stringMatching(/^Frontend developer, Maple Street Digital/),
    );
    expect(text).toContain("git.example.com/jordan-ellis/note-weaver");
  }, 30_000);

  test("puts the photo in the header and changes no text", async () => {
    const cv = mergeCv(fixtureDraft("graduate"), fixtureProfile("graduate"));

    const without = await readPdf(cv);
    const withPhoto = await readPdf({ ...cv, photo: SAMPLE_PHOTO });
    const invalid = await readPdf({
      ...cv,
      photo: "data:image/svg+xml;base64,PHN2Zy8+",
    });

    expect(without.images).toBe(0);
    expect(withPhoto.images).toBe(1);
    expect(withPhoto.text).toBe(without.text);
    expect(invalid.images).toBe(0);
    expect(invalid.text).toBe(without.text);
  }, 30_000);

  test("numbers the pages only when there's more than one", async () => {
    const cv = mergeCv(
      fixtureDraft("self-taught-developer"),
      fixtureProfile("self-taught-developer"),
    );
    const long = { ...cv, sections: [...cv.sections, ...cv.sections] };

    const single = await readPdf(cv);
    const several = await readPdf(long);

    expect(single.pages).toBe(1);
    expect(single.text).not.toMatch(/\d+ \/ \d+/);
    expect(several.pages).toBeGreaterThan(1);
    for (let page = 1; page <= several.pages; page++) {
      expect(several.text).toContain(
        `${String(page)} / ${String(several.pages)}`,
      );
    }
  }, 30_000);

  test("keeps every heading on the page of what comes under it", async () => {
    const cv = mergeCv(
      fixtureDraft("self-taught-developer"),
      fixtureProfile("self-taught-developer"),
    );
    const sectionTitles = cv.sections.map(({ title }) => title.toUpperCase());
    const leads = cv.sections.flatMap((section) =>
      "entries" in section
        ? section.entries.flatMap(({ title, bullets: [first] }) =>
            first === undefined ? [] : [{ title, bullet: `• ${first}` }],
          )
        : [],
    );
    const count = (lines: string[], test: (line: string) => boolean) =>
      lines.filter(test).length;

    // each blank line in the summary moves every later line down the page
    for (let shift = 0; shift < 40; shift++) {
      const { pageLines } = await readPdf({
        ...cv,
        summary: `${cv.summary ?? ""}${"\n".repeat(shift)}`,
        sections: [...cv.sections, ...cv.sections],
      });

      pageLines.forEach((lines, index) => {
        const where = `page ${String(index + 1)}, shifted ${String(shift)} lines`;
        if (index < pageLines.length - 1) {
          const last = lines.filter((line) => !/^\d+ \/ \d+$/.test(line));
          expect(sectionTitles, where).not.toContain(last.at(-1));
        }
        for (const { title, bullet } of leads) {
          expect(
            count(lines, (line) => bullet.startsWith(line)),
            `${title} on ${where}`,
          ).toBe(count(lines, (line) => line.startsWith(title)));
        }
      });
    }
  }, 60_000);
});
