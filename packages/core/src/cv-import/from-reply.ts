import type { ImportCvWire } from "../ai/wire.ts";
import { normalizeSkill } from "../fact-check.ts";
import { newId } from "../id.ts";
import type { Profile } from "../schemas/profile.ts";
import { isCodeLink } from "./links-in.ts";
import { datesIn, dayComesFirst, periodIn, type Period } from "./period.ts";
import type { CvToImport } from "./personal-details.ts";
import { joinPieces } from "./pieces.ts";
import { sourceWords, wordsMissingFrom } from "./same-words.ts";

export interface ImportedCv {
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

const linkNumbersIn = (text: string) =>
  Array.from(text.matchAll(/\blink (\d+)/g), ([, number]) => Number(number));

const given = <T extends object>(values: T) =>
  Object.fromEntries(
    Object.entries(values).filter(
      ([, value]) => value !== undefined && value !== "",
    ),
  ) as { [Key in keyof T]?: Exclude<T[Key], undefined> };

// The AI says what is where, and the app takes it from the text. A fact the text doesn't
// have, in the same words, is left out and reported.
export function fromImportCvWire(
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

  const withLinks = (value: string) =>
    value.replaceAll(
      /\[link (\d+)\]/g,
      (placeholder, number) =>
        links[Number(number) - 1]?.written ?? placeholder,
    );

  const fact = (value: string | null): string | undefined => {
    const trimmed = value?.trim().replaceAll(/\s+/g, " ") ?? "";
    if (trimmed === "") return undefined;
    if (!inText.has(trimmed)) {
      notInText.add(trimmed);
      return undefined;
    }
    usedFacts.push(trimmed);
    return withLinks(trimmed);
  };

  const period = (value: string | null): Period => {
    if (value === null) return {};
    const found = periodIn(value, dayFirst);
    if (found === null) return {};
    if (!datesIn(value).every((date) => inText.has(date))) {
      notInText.add(value);
      return {};
    }
    usedFacts.push(value);
    return found;
  };

  // when something was reached: the end of its dates
  const day = (value: string | null): string | undefined => {
    const { startDate, endDate } = period(value);
    return endDate ?? startDate;
  };

  const passage = (numbers: readonly number[]): string => {
    const own = numbers.filter(
      (number) =>
        !toAi.has(number) &&
        (pieces[number - 1] ?? "").replaceAll(PLACEHOLDER, "").trim() !== "",
    );
    own.forEach((number) => usedPieces.add(number));
    return withLinks(joinPieces(pieces, own));
  };

  // "Rota Maker - makes a fair plan" says the name twice once it's under its name
  const withoutName = (value: string, name: string | undefined) => {
    if (name === undefined || !value.startsWith(name)) return value;
    const rest = /^\s*[-–—:,]\s+(.+)$/su.exec(value.slice(name.length))?.[1];
    return rest === undefined
      ? value
      : rest.charAt(0).toUpperCase() + rest.slice(1);
  };

  const story = (
    item: { description: number[]; highlights: number[][] },
    name?: string,
  ) => {
    const inHighlights = new Set(item.highlights.flat());
    return {
      description: withoutName(
        passage(item.description.filter((number) => !inHighlights.has(number))),
        name,
      ),
      highlights: item.highlights
        .map((numbers) => withoutName(passage(numbers), name))
        .filter((highlight) => highlight !== ""),
    };
  };

  // the first of an item's links that fits; one that finds no place is left over
  const link = (
    values: readonly (string | null)[],
    fits: (url: string) => boolean = () => true,
  ): string | undefined => {
    const number = values
      .flatMap((value) => linkNumbersIn(value ?? ""))
      .find((candidate) => {
        const url = links[candidate - 1]?.url;
        return url !== undefined && fits(url);
      });
    if (number === undefined) return undefined;
    usedLinks.add(number);
    return links[number - 1]?.url;
  };

  // "Corner Bakery, Leeds" and "Rota Maker (author)", where the end is in its own field
  const withoutEnd = (name: string | undefined, end: string | undefined) => {
    if (name === undefined || end === undefined) return name;
    const bare = name.replace(/\)$/, "");
    const rest = [name, bare]
      .filter((text) => text.endsWith(end))
      .map((text) => text.slice(0, -end.length))
      .find((text) => /[\s(]$/.test(text))
      ?.replace(/[\s,·|(–—-]+$/u, "");
    return rest === undefined || rest === "" ? name : rest;
  };

  const headline = fact(reply.headline);
  const profile: Profile = {
    basics: { ...basics, ...(headline === undefined ? {} : { headline }) },
    work: reply.work.flatMap((item) => {
      const organization = fact(item.organization);
      const role = fact(item.role);
      if (organization === undefined && role === undefined) return [];
      const location = fact(item.location);
      const { startDate = "", endDate } = period(item.dates);
      return {
        id: newId("work"),
        organization: withoutEnd(organization, location) ?? "",
        role: role ?? "",
        startDate,
        ...given({ location, endDate }),
        ...story(item),
      };
    }),
    projects: reply.projects.flatMap((item) => {
      const role = fact(item.role);
      const name = withoutEnd(fact(item.name), role);
      if (name === undefined) return [];
      return {
        id: newId("proj"),
        name,
        kind: "personal" as const,
        ...given({
          role,
          url: link(item.links, (url) => !isCodeLink(url)),
          repoUrl: link(item.links, isCodeLink),
          ...period(item.dates),
        }),
        technologies: item.technologies.flatMap((value) => fact(value) ?? []),
        ...story(item, name),
      };
    }),
    education: reply.education.flatMap((item) => {
      const institution = fact(item.institution);
      const qualification = fact(item.qualification);
      if (institution === undefined && qualification === undefined) return [];
      const { startDate, endDate } = period(item.dates);
      return {
        id: newId("edu"),
        institution: institution ?? "",
        qualification: qualification ?? "",
        ...given({
          // a single year is the one somebody finished in
          startDate: startDate === endDate ? undefined : startDate,
          endDate,
          notes: passage(item.notes),
        }),
      };
    }),
    certificates: reply.certificates.flatMap((item) => {
      const name = fact(item.name);
      if (name === undefined) return [];
      return {
        id: newId("cert"),
        name,
        ...given({
          issuer: fact(item.issuer),
          date: day(item.dates),
          url: link([item.link]),
        }),
      };
    }),
    awards: reply.awards.flatMap((item) => {
      const title = fact(item.title);
      if (title === undefined) return [];
      return {
        id: newId("award"),
        title,
        ...given({
          awarder: fact(item.awarder),
          date: day(item.dates),
          description: passage(item.description),
        }),
      };
    }),
    volunteer: reply.volunteer.flatMap((item) => {
      const organization = fact(item.organization);
      const role = fact(item.role);
      if (organization === undefined && role === undefined) return [];
      return {
        id: newId("vol"),
        organization: organization ?? "",
        role: role ?? "",
        ...given(period(item.dates)),
        ...story(item),
      };
    }),
    languages: reply.languages.flatMap((item) => {
      const language = fact(item.language);
      if (language === undefined) return [];
      return {
        id: newId("lang"),
        language,
        level: fact(item.level) ?? "",
      };
    }),
    skills: reply.skills.flatMap((item) => {
      const named = item.items.flatMap((value) => fact(value) ?? []);
      const items = named.filter(
        (skill, index) =>
          named.findIndex(
            (other) => normalizeSkill(other) === normalizeSkill(skill),
          ) === index,
      );
      if (items.length === 0) return [];
      return {
        id: newId("skill"),
        group: fact(item.group) ?? "Skills",
        items,
      };
    }),
    notes: passage(reply.summary),
  };

  const isLeftOver = (piece: string, index: number) => {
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
  };

  return {
    profile,
    leftOver: pieces.filter(isLeftOver).map(withLinks),
    notInText: [...notInText],
  };
}
