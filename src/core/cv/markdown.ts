import type { CvDocument, CvEntry, CvLink, CvSection } from "./merge.ts";
import { cvLabels } from "./labels.ts";

// characters that would turn the user's text into formatting, links or HTML
const INLINE_SPECIAL = /[\\`*_[\]<>]/g;
// markers that start a heading, quote or list when they open a line
const LINE_START_SPECIAL = /^(\s*)([#>+-]|\d+[.)])/;

function escapeMarkdown(text: string): string {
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
  const details: string[] = [];
  const facts = [...meta, ...entry.links.map(link)].join(" · ");
  if (facts !== "") details.push(facts);
  if (entry.technologies.length > 0) {
    const names = entry.technologies.map(escapeMarkdown).join(", ");
    details.push(`${technologies}: ${names}`);
  }

  const lines = [`### ${heading}`];
  if (details.length > 0) {
    // two trailing spaces keep the lines apart without a paragraph between them
    lines.push("", details.join("  \n"));
  }
  if (entry.bullets.length > 0) {
    lines.push("");
    for (const bullet of entry.bullets)
      lines.push(`- ${escapeMarkdown(bullet)}`);
  }
  return lines;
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
    default: {
      const lines: string[] = [];
      for (const [index, entry] of section.entries.entries()) {
        if (index > 0) lines.push("");
        lines.push(...entryLines(entry, technologies));
      }
      return lines;
    }
  }
}

function cvToMarkdown(cv: CvDocument): string {
  const labels = cvLabels(cv.language);
  const { email, phone, location, links } = cv.contact;
  const contact = [email, phone, location]
    .filter((part) => part !== undefined)
    .map(escapeMarkdown)
    .join(" · ");
  const blocks = [`# ${escapeMarkdown(cv.name)}`];
  if (cv.headline !== undefined) blocks.push(escapeMarkdown(cv.headline));
  blocks.push(
    [contact, links.map(link).join(" · ")]
      .filter((line) => line !== "")
      .join("  \n"),
  );
  if (cv.summary !== undefined) blocks.push(...paragraphs(cv.summary));
  for (const section of cv.sections) {
    const body = sectionBody(section, labels.technologies);
    blocks.push(
      [`## ${escapeMarkdown(section.title)}`, "", ...body].join("\n"),
    );
  }
  return `${blocks.filter((block) => block !== "").join("\n\n")}\n`;
}

export { cvToMarkdown, escapeMarkdown };
