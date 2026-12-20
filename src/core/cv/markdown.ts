import type { CvDocument, CvEntry, CvLink, CvSection } from "./merge.ts";
import { cvLabels } from "./labels.ts";

// characters that would turn the user's text into formatting, links or HTML
const INLINE_SPECIAL = /[\\`*_[\]<>]/g;
// markers that start a heading, quote or list when they open a line
const LINE_START_SPECIAL = /^(\s*)([#>+-]|\d+[.)])/;

export function escapeMarkdown(text: string): string {
  return text
    .replace(/\s*\n\s*/g, " ")
    .replace(INLINE_SPECIAL, (character) => `\\${character}`)
    .replace(
      LINE_START_SPECIAL,
      (_, space: string, marker: string) =>
        `${space}${marker.replace(/([#>+.)-])$/, "\\$1")}`,
    );
}

function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => escapeMarkdown(paragraph.trim()))
    .filter((paragraph) => paragraph !== "");
}

function link({ label, url }: CvLink): string {
  // a URL in angle brackets may hold any character but these
  return `[${escapeMarkdown(label)}](<${url.replace(/[<>\s]/g, encodeURIComponent)}>)`;
}

function entryLines(entry: CvEntry, technologies: string): string[] {
  const heading = [entry.title, entry.subtitle]
    .filter((part) => part !== undefined)
    .map(escapeMarkdown)
    .join(", ");
  const meta = [entry.location, entry.period]
    .filter((part) => part !== undefined)
    .map(escapeMarkdown);
  const details = [
    [...meta, ...entry.links.map(link)].join(" · "),
    entry.technologies.length > 0
      ? `${technologies}: ${entry.technologies.map(escapeMarkdown).join(", ")}`
      : "",
  ].filter((line) => line !== "");
  return [
    `### ${heading}`,
    // two trailing spaces keep the lines apart without a paragraph between them
    ...(details.length > 0 ? ["", details.join("  \n")] : []),
    ...(entry.bullets.length > 0
      ? ["", ...entry.bullets.map((bullet) => `- ${escapeMarkdown(bullet)}`)]
      : []),
  ];
}

function sectionBody(section: CvSection, technologies: string): string[] {
  switch (section.kind) {
    case "skills":
      return section.groups.map(
        ({ name, skills }) =>
          `- **${escapeMarkdown(name)}:** ${skills.map(escapeMarkdown).join(", ")}`,
      );
    case "languages":
      return section.languages.map(
        ({ language, level }) =>
          `- ${escapeMarkdown(language)}: ${escapeMarkdown(level)}`,
      );
    default:
      return section.entries.flatMap((entry, index) => [
        ...(index > 0 ? [""] : []),
        ...entryLines(entry, technologies),
      ]);
  }
}

export function cvToMarkdown(cv: CvDocument): string {
  const labels = cvLabels(cv.language);
  const { email, phone, location, links } = cv.contact;
  const contact = [email, phone, location]
    .filter((part) => part !== undefined)
    .map(escapeMarkdown)
    .join(" · ");
  const blocks = [
    `# ${escapeMarkdown(cv.name)}`,
    cv.headline === undefined ? "" : escapeMarkdown(cv.headline),
    [contact, links.map(link).join(" · ")]
      .filter((line) => line !== "")
      .join("  \n"),
    ...(cv.summary === undefined ? [] : paragraphs(cv.summary)),
    ...cv.sections.map((section) =>
      [
        `## ${escapeMarkdown(section.title)}`,
        "",
        ...sectionBody(section, labels.technologies),
      ].join("\n"),
    ),
  ];
  return `${blocks.filter((block) => block !== "").join("\n\n")}\n`;
}
