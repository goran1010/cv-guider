import { Packer } from "docx";
import { describe, expect, test } from "vitest";
import { mergeCv, type CvDocument } from "../../../../src/core/index.ts";
import {
  FIXTURE_PERSONAS,
  fixtureDraft,
  fixtureProfile,
  type FixturePersona,
} from "../../../../src/core/testing/fixtures.ts";
import { SAMPLE_PHOTO } from "../../../../src/core/testing/samples.ts";
import { cvDocx } from "../../../../src/components/CvDocx/cvDocx.ts";
import { docxText } from "../../../../src/utils/sourceFiles/docxText.ts";
import { unzipFile } from "../../../../src/utils/sourceFiles/zip.ts";

function exampleCv(persona: FixturePersona): CvDocument {
  return mergeCv(fixtureDraft(persona), fixtureProfile(persona));
}

async function wordFile(cv: CvDocument): Promise<Uint8Array<ArrayBuffer>> {
  const blob = await Packer.toBlob(cvDocx(cv));
  return new Uint8Array(await blob.arrayBuffer());
}

async function part(cv: CvDocument, name: string): Promise<string> {
  const bytes = await unzipFile(await wordFile(cv), name, 5_000_000);
  if (bytes === undefined) throw new Error(`No ${name}`);
  return new TextDecoder().decode(bytes);
}

function count(text: string, piece: string): number {
  return text.split(piece).length - 1;
}

function squeeze(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

// every piece of text the CV has, as it's written in the profile and the draft
function piecesOf(cv: CvDocument): string[] {
  const pieces = [cv.name];
  if (cv.headline !== undefined) pieces.push(cv.headline);
  if (cv.summary !== undefined) pieces.push(cv.summary);
  for (const section of cv.sections) {
    pieces.push(section.title);
    if (section.kind === "skills") {
      for (const { name, skills } of section.groups) {
        pieces.push(`${name}: ${skills.join(", ")}`);
      }
    } else if (section.kind === "languages") {
      for (const { language, level } of section.languages) {
        pieces.push(`${language}: ${level}`);
      }
    } else {
      for (const entry of section.entries) {
        pieces.push(entry.title, ...entry.bullets);
      }
    }
  }
  return pieces;
}

describe("cvDocx", () => {
  test.each(FIXTURE_PERSONAS)(
    "has every piece of the %s CV for the app's own reader",
    async (persona) => {
      const cv = exampleCv(persona);

      const text = squeeze(await docxText(await wordFile(cv)));

      for (const piece of piecesOf(cv)) {
        expect(text).toContain(squeeze(piece));
      }
    },
  );

  test("marks the name, the sections and the entries as headings, and bullets as a list", async () => {
    const cv = exampleCv("self-taught-developer");
    let entries = 0;
    let bullets = 0;
    for (const section of cv.sections) {
      if (section.kind !== "skills" && section.kind !== "languages") {
        entries += section.entries.length;
        for (const entry of section.entries) bullets += entry.bullets.length;
      }
    }

    const document = await part(cv, "word/document.xml");

    expect(count(document, '<w:pStyle w:val="Title"/>')).toBe(1);
    expect(count(document, '<w:pStyle w:val="Heading1"/>')).toBe(
      cv.sections.length,
    );
    expect(count(document, '<w:pStyle w:val="Heading2"/>')).toBe(entries);
    expect(count(document, "<w:numPr>")).toBe(bullets);
  });

  test("names its title and its language", async () => {
    const cv = exampleCv("graduate");

    expect(await part(cv, "docProps/core.xml")).toContain(
      "<dc:title>Sam Carter - CV</dc:title>",
    );
    expect(await part(cv, "word/styles.xml")).toContain('<w:lang w:val="en"/>');
  });

  test("links the email address and web addresses", async () => {
    const cv = exampleCv("graduate");

    const links = await part(cv, "word/_rels/document.xml.rels");

    expect(links).toContain('Target="mailto:sam.carter@example.com"');
    expect(links).toContain('Target="https://git.example.com/sam-carter"');
  });

  test("has the photo, described, only when the CV shows it", async () => {
    const profile = fixtureProfile("graduate");
    profile.basics.photo = SAMPLE_PHOTO;
    const withPhoto = mergeCv(fixtureDraft("graduate"), profile);

    expect(await part(withPhoto, "word/document.xml")).toContain(
      'descr="Photo of Sam Carter"',
    );
    expect(
      await part(exampleCv("graduate"), "word/document.xml"),
    ).not.toContain("<w:drawing>");
  });
});
