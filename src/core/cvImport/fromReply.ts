import type { ImportCvWire } from "../ai/wire.ts";
import { normalizeSkill } from "../factCheck.ts";
import { newId } from "../id.ts";
import type {
  AwardItem,
  CertificateItem,
  EducationItem,
  LanguageItem,
  Profile,
  ProjectItem,
  SkillGroup,
  VolunteerItem,
  WorkItem,
} from "../schemas/profile.ts";
import { isCodeLink } from "./linksIn.ts";
import { datesIn, dayComesFirst, periodIn, type Period } from "./period.ts";
import type { CvToImport } from "./personalDetails.ts";
import { joinPieces } from "./pieces.ts";
import { sourceWords, wordsMissingFrom } from "./sameWords.ts";

interface ImportedCv {
  // in the profile's shape. What the CV doesn't say stays empty, also where the profile
  // needs it, for the person to fill in.
  profile: Profile;
  // pieces of the text that went nowhere
  leftOver: string[];
  // what the AI gave and the text doesn't have, left out
  notInText: string[];
}

// what stands around the facts: headings, labels such as "Code: [link 1]" and the small
// words of a sentence
const FILLER = `
  about me summary profile objective personal information details curriculum vitae resume cv contact
  work professional employment experience history career projects portfolio things i've built what done
  education training studies school qualifications certificates certifications licenses awards honors achievements
  volunteer volunteering community languages language other mother tongue listening reading speaking writing
  skills technical digital tools technologies know know-how coding interests hobbies references
  code source repository repo live demo website link
  a an and as at before by for from i i'm in is it my of on or since some that the then to until was with
`;

const PLACEHOLDER = /\[(?:link(?: \d+)?|name|email|phone number)\]/g;

type LinkKind = "code" | "site" | "any";

function linkNumbersIn(text: string): number[] {
  return Array.from(text.matchAll(/\blink (\d+)/g), ([, number]) =>
    Number(number),
  );
}

// the profile keeps no blank text
function unlessEmpty(text: string): string | undefined {
  if (text === "") return undefined;
  return text;
}

// "Rota Maker - makes a fair plan" says the name twice once it's under its name
function withoutName(value: string, name: string | undefined): string {
  if (name === undefined || !value.startsWith(name)) return value;
  const rest = /^\s*[-–—:,]\s+(.+)$/su.exec(value.slice(name.length))?.[1];
  if (rest === undefined) return value;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

// "Corner Bakery, Leeds" and "Rota Maker (author)", where the end is in its own field
function withoutEnd(
  name: string | undefined,
  end: string | undefined,
): string | undefined {
  if (name === undefined || end === undefined) return name;
  const withoutBracket = name.replace(/\)$/, "");
  for (const text of [name, withoutBracket]) {
    if (!text.endsWith(end)) continue;
    const before = text.slice(0, -end.length);
    if (!/[\s(]$/.test(before)) continue;
    const rest = before.replace(/[\s,·|(–—-]+$/u, "");
    if (rest === "") return name;
    return rest;
  }
  return name;
}

// The AI says what is where, and the app takes it from the text. A fact the text doesn't
// have, in the same words, is left out and reported.
function fromImportCvWire(
  reply: ImportCvWire,
  { basics, links, text }: CvToImport,
  pieces: readonly string[],
): ImportedCv {
  const toAi = new Set(reply.addressedToAi);
  const ownText = pieces.filter((_, index) => !toAi.has(index + 1)).join("\n");
  const inText = sourceWords(ownText);
  const dayFirst = dayComesFirst(text);

  const usedPieces = new Set<number>();
  const usedLinks = new Set<number>();
  const usedFacts: string[] = [];
  const notInText = new Set<string>();

  function withLinks(value: string): string {
    return value.replaceAll(
      /\[link (\d+)\]/g,
      (placeholder, number) =>
        links[Number(number) - 1]?.written ?? placeholder,
    );
  }

  function fact(value: string | null): string | undefined {
    const trimmed = value?.trim().replaceAll(/\s+/g, " ") ?? "";
    if (trimmed === "") return undefined;
    if (!inText.has(trimmed)) {
      notInText.add(trimmed);
      return undefined;
    }
    usedFacts.push(trimmed);
    return withLinks(trimmed);
  }

  function factsOf(values: readonly (string | null)[]): string[] {
    const found: string[] = [];
    for (const value of values) {
      const checked = fact(value);
      if (checked !== undefined) found.push(checked);
    }
    return found;
  }

  function period(value: string | null): Period {
    if (value === null) return {};
    const found = periodIn(value, dayFirst);
    if (found === null) return {};
    if (!datesIn(value).every((date) => inText.has(date))) {
      notInText.add(value);
      return {};
    }
    usedFacts.push(value);
    return found;
  }

  // when something was reached: the end of its dates
  function day(value: string | null): string | undefined {
    const { startDate, endDate } = period(value);
    return endDate ?? startDate;
  }

  function passage(numbers: readonly number[]): string {
    const own = numbers.filter(
      (number) =>
        !toAi.has(number) &&
        (pieces[number - 1] ?? "").replaceAll(PLACEHOLDER, "").trim() !== "",
    );
    for (const number of own) usedPieces.add(number);
    return withLinks(joinPieces(pieces, own));
  }

  function story(
    item: { description: number[]; highlights: number[][] },
    name?: string,
  ): { description: string; highlights: string[] } {
    const inHighlights = new Set(item.highlights.flat());
    const description = passage(
      item.description.filter((number) => !inHighlights.has(number)),
    );
    const highlights = item.highlights
      .map((numbers) => withoutName(passage(numbers), name))
      .filter((highlight) => highlight !== "");
    return { description: withoutName(description, name), highlights };
  }

  // the first of an item's links of the kind asked for; one that finds no place is
  // left over
  function link(
    values: readonly (string | null)[],
    kind: LinkKind,
  ): string | undefined {
    for (const value of values) {
      for (const number of linkNumbersIn(value ?? "")) {
        const url = links[number - 1]?.url;
        if (url === undefined) continue;
        if (kind === "code" && !isCodeLink(url)) continue;
        if (kind === "site" && isCodeLink(url)) continue;
        usedLinks.add(number);
        return url;
      }
    }
    return undefined;
  }

  const headline = fact(reply.headline);

  const work: WorkItem[] = [];
  for (const item of reply.work) {
    const organization = fact(item.organization);
    const role = fact(item.role);
    if (organization === undefined && role === undefined) continue;
    const location = fact(item.location);
    const { startDate = "", endDate } = period(item.dates);
    work.push({
      id: newId("work"),
      organization: withoutEnd(organization, location) ?? "",
      role: role ?? "",
      startDate,
      location,
      endDate,
      ...story(item),
    });
  }

  const projects: ProjectItem[] = [];
  for (const item of reply.projects) {
    const role = fact(item.role);
    const name = withoutEnd(fact(item.name), role);
    if (name === undefined) continue;
    const url = link(item.links, "site");
    const repoUrl = link(item.links, "code");
    const { startDate, endDate } = period(item.dates);
    projects.push({
      id: newId("proj"),
      name,
      kind: "personal",
      role,
      url,
      repoUrl,
      startDate,
      endDate,
      technologies: factsOf(item.technologies),
      ...story(item, name),
    });
  }

  const education: EducationItem[] = [];
  for (const item of reply.education) {
    const institution = fact(item.institution);
    const qualification = fact(item.qualification);
    if (institution === undefined && qualification === undefined) continue;
    const { startDate, endDate } = period(item.dates);
    education.push({
      id: newId("edu"),
      institution: institution ?? "",
      qualification: qualification ?? "",
      // a single year is the one somebody finished in
      startDate: startDate === endDate ? undefined : startDate,
      endDate,
      notes: unlessEmpty(passage(item.notes)),
    });
  }

  const certificates: CertificateItem[] = [];
  for (const item of reply.certificates) {
    const name = fact(item.name);
    if (name === undefined) continue;
    certificates.push({
      id: newId("cert"),
      name,
      issuer: fact(item.issuer),
      date: day(item.dates),
      url: link([item.link], "any"),
    });
  }

  const awards: AwardItem[] = [];
  for (const item of reply.awards) {
    const title = fact(item.title);
    if (title === undefined) continue;
    awards.push({
      id: newId("award"),
      title,
      awarder: fact(item.awarder),
      date: day(item.dates),
      description: unlessEmpty(passage(item.description)),
    });
  }

  const volunteer: VolunteerItem[] = [];
  for (const item of reply.volunteer) {
    const organization = fact(item.organization);
    const role = fact(item.role);
    if (organization === undefined && role === undefined) continue;
    const { startDate, endDate } = period(item.dates);
    volunteer.push({
      id: newId("vol"),
      organization: organization ?? "",
      role: role ?? "",
      startDate,
      endDate,
      ...story(item),
    });
  }

  const languages: LanguageItem[] = [];
  for (const item of reply.languages) {
    const language = fact(item.language);
    if (language === undefined) continue;
    languages.push({
      id: newId("lang"),
      language,
      level: fact(item.level) ?? "",
    });
  }

  const skills: SkillGroup[] = [];
  for (const item of reply.skills) {
    const items: string[] = [];
    for (const skill of factsOf(item.items)) {
      const known = items.some(
        (other) => normalizeSkill(other) === normalizeSkill(skill),
      );
      if (!known) items.push(skill);
    }
    if (items.length === 0) continue;
    skills.push({
      id: newId("skill"),
      group: fact(item.group) ?? "Skills",
      items,
    });
  }

  const profile: Profile = {
    basics: { ...basics, headline },
    work,
    projects,
    education,
    certificates,
    awards,
    volunteer,
    languages,
    skills,
    notes: passage(reply.summary),
  };

  function isLeftOver(piece: string, index: number): boolean {
    const hasUnusedLink = linkNumbersIn(piece).some(
      (number) => !usedLinks.has(number),
    );
    if (hasUnusedLink) return true;
    if (usedPieces.has(index + 1)) return false;
    const { all, missing } = wordsMissingFrom(
      [FILLER, ...usedFacts],
      piece.replaceAll(PLACEHOLDER, ""),
    );
    // one word of several, such as "(online)", isn't worth pointing out
    return missing > 1 || (missing === 1 && all === 1);
  }

  return {
    profile,
    leftOver: pieces.filter(isLeftOver).map(withLinks),
    notInText: [...notInText],
  };
}

export { fromImportCvWire };
export type { ImportedCv };
