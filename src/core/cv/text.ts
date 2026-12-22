import { cvLabels } from "./labels.ts";
import type { CvDocument, CvEntry, CvSection } from "./merge.ts";

function line(text: string): string {
  return text.replace(/\s*\n\s*/g, " ");
}

function entryLines(entry: CvEntry, technologies: string): string[] {
  return [
    line(
      [entry.title, entry.subtitle]
        .filter((part) => part !== undefined)
        .join(", "),
    ),
    line(
      [entry.location, entry.period]
        .filter((part) => part !== undefined)
        .join(" | "),
    ),
    ...entry.links.map(({ label, url }) => `${line(label)}: ${url}`),
    entry.technologies.length > 0
      ? `${technologies}: ${entry.technologies.map(line).join(", ")}`
      : "",
    ...entry.bullets.map((bullet) => `- ${line(bullet)}`),
  ].filter((text) => text !== "");
}

function sectionBody(section: CvSection, technologies: string): string[] {
  switch (section.kind) {
    case "skills":
      return section.groups.map(
        ({ name, skills }) => `${line(name)}: ${skills.map(line).join(", ")}`,
      );
    case "languages":
      return section.languages.map(
        ({ language, level }) => `${line(language)}: ${line(level)}`,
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

// for pasting into application forms, which take plain text only
function cvToText(cv: CvDocument): string {
  const labels = cvLabels(cv.language);
  const { email, phone, location, links } = cv.contact;
  const header = [
    line(cv.name),
    cv.headline === undefined ? "" : line(cv.headline),
    [email, phone, location].filter((part) => part !== undefined).join(" | "),
    ...links.map(({ label, url }) => `${line(label)}: ${url}`),
  ].filter((text) => text !== "");
  const blocks = [
    header.join("\n"),
    cv.summary?.trim() ?? "",
    ...cv.sections.map((section) =>
      [
        section.title.toLocaleUpperCase(cv.language),
        "",
        ...sectionBody(section, labels.technologies),
      ].join("\n"),
    ),
  ];
  return `${blocks.filter((block) => block !== "").join("\n\n")}\n`;
}

export { cvToText };
