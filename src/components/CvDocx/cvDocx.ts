import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  Tab,
  TabStopType,
  TextRun,
  TextWrappingSide,
  TextWrappingType,
  VerticalPositionRelativeFrom,
  type IRunOptions,
  type ParagraphChild,
} from "docx";
import {
  cvLabels,
  isPhoto,
  type BulletSectionKind,
  type CvDocument,
  type CvEntry,
  type CvSection,
} from "../../core/index.ts";
import { displayUrl, isWebUrl } from "../CvPdf/utils/webLinks.ts";

// The PDF's look in Word's units: sizes in half-points, spacing and widths in
// twentieths of a point. Calibri is named, not embedded; Carlito, in the PDF, has
// its metrics.
const FONT = "Calibri";
const ACCENT = "1F4E79";
const INK = "1F2933";
const MUTED = "52606D";
const RULE = "C5D3E3";
const BODY_SIZE = 21;
const SMALL_SIZE = 19;
const PERIOD_SIZE = 18;
// Word's single line is about 1.2 times the font size already, so 1.1 of it comes
// near the PDF's 1.35
const LINE = 264;
const A4 = { width: 11906, height: 16838 };
const MARGIN = { top: 720, bottom: 880, left: 1000, right: 1000 };
const TEXT_WIDTH = A4.width - MARGIN.left - MARGIN.right;
// 75 points as in the PDF, in Word's pixels; the photo is always square
const PHOTO_PIXELS = 100;
// 16 points, in the English Metric Units a drawing's margins take
const PHOTO_GAP = 203_200;
const BULLETS = "bullets";
const HEADER_RULE = {
  bottom: { style: BorderStyle.SINGLE, size: 12, color: ACCENT, space: 6 },
};

// TextRun takes a string too, and the lint rule then reads `bold` as String's old
// bold(); options typed as a run's keep it to the run's own
function textRun(options: IRunOptions): TextRun {
  return new TextRun(options);
}

interface HeaderLine {
  style: string;
  children: ParagraphChild[];
}

function link(url: string, text: string): ParagraphChild {
  if (!isWebUrl(url)) return new TextRun(text);
  return new ExternalHyperlink({
    link: url,
    children: [textRun({ text, color: ACCENT })],
  });
}

// the parts of one line, with a separator between each two
function joined(parts: ParagraphChild[], separator: string): ParagraphChild[] {
  const children: ParagraphChild[] = [];
  for (const [index, part] of parts.entries()) {
    if (index > 0) children.push(new TextRun(separator));
    children.push(part);
  }
  return children;
}

function bytesOf(dataUrl: string): Uint8Array {
  const text = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index++) {
    bytes[index] = text.charCodeAt(index);
  }
  return bytes;
}

// top right, beside the name and contact details, as in the PDF
function photo(dataUrl: string, name: string): ImageRun {
  return new ImageRun({
    type: "jpg",
    data: bytesOf(dataUrl),
    transformation: { width: PHOTO_PIXELS, height: PHOTO_PIXELS },
    altText: { name: "Photo", description: `Photo of ${name}` },
    floating: {
      horizontalPosition: {
        relative: HorizontalPositionRelativeFrom.MARGIN,
        align: HorizontalPositionAlign.RIGHT,
      },
      verticalPosition: {
        relative: VerticalPositionRelativeFrom.PARAGRAPH,
        offset: 0,
      },
      wrap: {
        type: TextWrappingType.SQUARE,
        side: TextWrappingSide.LEFT,
        margins: { distL: PHOTO_GAP },
      },
    },
  });
}

function header(cv: CvDocument): Paragraph[] {
  const { email, phone, location, links } = cv.contact;
  const name: ParagraphChild[] = [new TextRun(cv.name)];
  if (isPhoto(cv.photo)) name.unshift(photo(cv.photo, cv.name));
  const lines: HeaderLine[] = [{ style: "Title", children: name }];

  if (cv.headline !== undefined) {
    lines.push({ style: "Headline", children: [new TextRun(cv.headline)] });
  }

  const reach: ParagraphChild[] = [];
  if (location !== undefined) reach.push(new TextRun(location));
  if (phone !== undefined) reach.push(new TextRun(phone));
  if (email !== undefined) {
    reach.push(
      new ExternalHyperlink({
        link: `mailto:${email}`,
        children: [textRun({ text: email, color: ACCENT })],
      }),
    );
  }
  if (reach.length > 0) {
    lines.push({ style: "Contact", children: joined(reach, "  |  ") });
  }

  const web = links.map(({ url }) => link(url, displayUrl(url)));
  if (web.length > 0) {
    lines.push({ style: "Contact", children: joined(web, "  |  ") });
  }

  // the rule under the header goes under its last line
  const paragraphs: Paragraph[] = [];
  for (const [index, { style, children }] of lines.entries()) {
    const isLast = index === lines.length - 1;
    paragraphs.push(
      new Paragraph({ style, children, border: isLast ? HEADER_RULE : {} }),
    );
  }
  return paragraphs;
}

// a project's address is worth reading, on paper too; a certificate's is an opaque one
function entryLinks(entry: CvEntry, kind: BulletSectionKind): ParagraphChild[] {
  const links: ParagraphChild[] = [];
  for (const { label, url } of entry.links) {
    links.push(link(url, kind === "projects" ? displayUrl(url) : label));
  }
  return joined(links, "  ·  ");
}

function entryParagraphs(
  entry: CvEntry,
  kind: BulletSectionKind,
  technologies: string,
): Paragraph[] {
  const heading: ParagraphChild[] = [new TextRun(entry.title)];
  if (entry.subtitle !== undefined) {
    heading.push(textRun({ text: `, ${entry.subtitle}`, bold: false }));
  }
  const whereAndWhen: string[] = [];
  if (entry.location !== undefined) whereAndWhen.push(entry.location);
  if (entry.period !== undefined) whereAndWhen.push(entry.period);
  if (whereAndWhen.length > 0) {
    // on a tab stop at the right margin
    heading.push(
      textRun({
        children: [new Tab(), whereAndWhen.join("  ·  ")],
        bold: false,
        size: PERIOD_SIZE,
        color: MUTED,
      }),
    );
  }

  const paragraphs = [
    new Paragraph({
      style: "Heading2",
      tabStops: [{ type: TabStopType.RIGHT, position: TEXT_WIDTH }],
      children: heading,
    }),
  ];
  if (entry.links.length > 0) {
    paragraphs.push(
      new Paragraph({
        style: "EntryDetail",
        children: entryLinks(entry, kind),
      }),
    );
  }
  if (entry.technologies.length > 0) {
    paragraphs.push(
      new Paragraph({
        style: "EntryDetail",
        text: `${technologies}: ${entry.technologies.join(", ")}`,
      }),
    );
  }
  for (const bullet of entry.bullets) {
    paragraphs.push(
      new Paragraph({
        style: "Bullet",
        numbering: { reference: BULLETS, level: 0 },
        text: bullet,
      }),
    );
  }
  return paragraphs;
}

function sectionParagraphs(
  section: CvSection,
  technologies: string,
): Paragraph[] {
  const paragraphs = [
    new Paragraph({ style: "Heading1", text: section.title }),
  ];

  if (section.kind === "skills") {
    for (const { name, skills } of section.groups) {
      paragraphs.push(
        new Paragraph({
          style: "Line",
          children: [
            textRun({ text: `${name}: `, bold: true }),
            new TextRun(skills.join(", ")),
          ],
        }),
      );
    }
    return paragraphs;
  }

  if (section.kind === "languages") {
    const languages: ParagraphChild[] = [];
    for (const { language, level } of section.languages) {
      languages.push(new TextRun(`${language}: ${level}`));
    }
    paragraphs.push(
      new Paragraph({ style: "Line", children: joined(languages, "  ·  ") }),
    );
    return paragraphs;
  }

  for (const entry of section.entries) {
    paragraphs.push(...entryParagraphs(entry, section.kind, technologies));
  }
  return paragraphs;
}

// One column with Word's own headings and lists, so applicant tracking systems and
// screen readers find its parts. Page numbers are left out: Word would print them
// on a CV of one page too.
function cvDocx(cv: CvDocument): Document {
  const { technologies } = cvLabels(cv.language);
  const children = header(cv);
  if (cv.summary !== undefined) {
    children.push(new Paragraph({ style: "Summary", text: cv.summary }));
  }
  for (const section of cv.sections) {
    children.push(...sectionParagraphs(section, technologies));
  }

  return new Document({
    title: cv.name.trim() === "" ? "CV" : `${cv.name} - CV`,
    creator: "CVGuider",
    lastModifiedBy: "CVGuider",
    styles: {
      default: {
        document: {
          run: {
            font: FONT,
            size: BODY_SIZE,
            color: INK,
            language: { value: cv.language },
          },
          paragraph: { spacing: { line: LINE, before: 0, after: 0 } },
        },
        title: {
          run: {
            font: FONT,
            size: 48,
            bold: true,
            color: INK,
            allCaps: true,
            characterSpacing: 6,
          },
          paragraph: { spacing: { line: 240, before: 0, after: 0 } },
        },
        heading1: {
          run: {
            font: FONT,
            size: BODY_SIZE,
            bold: true,
            color: ACCENT,
            allCaps: true,
            characterSpacing: 8,
          },
          paragraph: {
            spacing: { before: 240, after: 40 },
            keepNext: true,
            border: {
              bottom: {
                style: BorderStyle.SINGLE,
                size: 6,
                color: RULE,
                space: 2,
              },
            },
          },
        },
        heading2: {
          run: { font: FONT, size: 22, bold: true, color: INK },
          paragraph: {
            spacing: { before: 100, after: 0 },
            keepNext: true,
          },
        },
      },
      paragraphStyles: [
        {
          id: "Headline",
          name: "Headline",
          basedOn: "Normal",
          run: {
            bold: true,
            color: ACCENT,
            allCaps: true,
            characterSpacing: 8,
          },
          paragraph: { spacing: { before: 80 } },
        },
        {
          id: "Contact",
          name: "Contact",
          basedOn: "Normal",
          run: { size: SMALL_SIZE, color: MUTED },
          paragraph: { spacing: { before: 60 } },
        },
        {
          id: "Summary",
          name: "Summary",
          basedOn: "Normal",
          paragraph: { spacing: { before: 200 } },
        },
        {
          id: "EntryDetail",
          name: "Entry detail",
          basedOn: "Normal",
          run: { size: SMALL_SIZE, color: MUTED },
          paragraph: { keepNext: true },
        },
        {
          id: "Bullet",
          name: "Bullet",
          basedOn: "Normal",
          paragraph: { spacing: { before: 40 } },
        },
        {
          id: "Line",
          name: "Line",
          basedOn: "Normal",
          paragraph: { spacing: { before: 60 } },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: BULLETS,
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: { indent: { left: 220, hanging: 220 } },
                run: { color: ACCENT },
              },
            },
          ],
        },
      ],
    },
    sections: [
      { properties: { page: { size: A4, margin: MARGIN } }, children },
    ],
  });
}

// the entry the app loads on demand, with the docx package
async function renderCvDocx(cv: CvDocument): Promise<Blob> {
  return Packer.toBlob(cvDocx(cv));
}

export { cvDocx, renderCvDocx };
