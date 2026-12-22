// Reads the made-up CVs in fixtures/cvs/ with what has to come out of each, listed in
// cvs.json.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import * as z from "zod";
import {
  normalizeSkill,
  partialDateSchema,
  sourceWords,
  type ImportCvResult,
} from "../src/core/index.ts";

const texts = z.array(z.string());

const dated = {
  startDate: partialDateSchema.optional(),
  endDate: partialDateSchema.optional(),
};

// passages that have to be somewhere in the item's description or bullets
const says = texts.default([]);

const listedCvSchema = z.strictObject({
  file: z.string(),
  layout: z.string(),
  contact: z.strictObject({
    name: z.string(),
    location: z.string().optional(),
    emails: texts,
    phoneNumbers: texts,
    links: texts,
  }),
  work: z.array(
    z.strictObject({
      organization: z.string(),
      role: z.string(),
      location: z.string().optional(),
      ...dated,
      says,
    }),
  ),
  projects: z.array(
    z.strictObject({
      name: z.string(),
      ...dated,
      technologies: texts,
      links: texts.default([]),
      says,
    }),
  ),
  education: z.array(
    z.strictObject({
      institution: z.string(),
      qualification: z.string().optional(),
      ...dated,
    }),
  ),
  certificates: z.array(
    z.strictObject({
      name: z.string(),
      issuer: z.string().optional(),
      date: partialDateSchema.optional(),
    }),
  ),
  awards: z.array(
    z.strictObject({
      title: z.string(),
      awarder: z.string().optional(),
      date: partialDateSchema.optional(),
    }),
  ),
  volunteer: z.array(
    z.strictObject({
      organization: z.string(),
      role: z.string().optional(),
      ...dated,
      says,
    }),
  ),
  languages: z.array(
    z.strictObject({ language: z.string(), level: z.string().optional() }),
  ),
  skills: texts,
  // what must not become part of an item
  leaveOut: texts,
});

type ListedCv = z.infer<typeof listedCvSchema>;

interface CvToTry extends ListedCv {
  text: string;
}

async function readCvs(dir: string): Promise<CvToTry[]> {
  const listed = z
    .array(listedCvSchema)
    .parse(JSON.parse(await readFile(join(dir, "cvs.json"), "utf8")));
  return Promise.all(
    listed.map(async (cv) => ({
      ...cv,
      text: await readFile(join(dir, cv.file), "utf8"),
    })),
  );
}

interface CvScore {
  // how many of the listed facts came out
  found: number;
  missed: string[];
  // items and skills that aren't on the list, to be read
  unlisted: string[];
  // what had to stay out and didn't
  said: string[];
}

type Item = Record<string, unknown>;

const KEYS = {
  work: "organization",
  projects: "name",
  education: "institution",
  certificates: "name",
  awards: "title",
  volunteer: "organization",
  languages: "language",
} as const;

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "object" && value !== null) {
    return Object.values(value).flatMap(strings);
  }
  return [];
}

function hasListed(item: Item, field: string, value: string): boolean {
  if (/date$/i.test(field)) return item[field] === value;
  let among = item[field];
  if (field === "says") among = [item["description"], item["highlights"]];
  if (field === "links") among = [item["url"], item["repoUrl"]];
  const actual = strings(among);
  if (field === "says" || field === "institution") {
    return sourceWords(actual.join("\n")).has(value);
  }
  // as long as each other, so that a place left in an employer's name counts as a
  // mistake; a school has no field of its own for it
  return actual.some(
    (text) => sourceWords(text).has(value) && sourceWords(value).has(text),
  );
}

function factsIn(entry: Item): { field: string; value: string }[] {
  const facts: { field: string; value: string }[] = [];
  for (const [field, values] of Object.entries(entry)) {
    for (const value of strings(values)) facts.push({ field, value });
  }
  return facts;
}

// of two jobs at one place, the one that has more of the entry right
function matching(
  entry: Item,
  items: readonly Item[],
  key: string,
): Item | undefined {
  function right(item: Item): number {
    return factsIn(entry).filter(({ field, value }) =>
      hasListed(item, field, value),
    ).length;
  }
  return items
    .filter((item) =>
      sourceWords(strings(item[key]).join("")).has(
        strings(entry[key]).join(""),
      ),
    )
    .toSorted((a, b) => right(b) - right(a))[0];
}

// Facts count one by one: a job with the wrong end date has the rest right.
function scoreCv(
  cv: ListedCv,
  { profile }: Pick<ImportCvResult, "profile">,
): CvScore {
  const missed: string[] = [];
  const unlisted: string[] = [];
  let found = 0;
  function count(ok: boolean, what: string) {
    if (ok) found += 1;
    else missed.push(what);
  }

  for (const [list, key] of Object.entries(KEYS)) {
    const items: Item[] = profile[list as keyof typeof KEYS];
    const listed: Item[] = cv[list as keyof typeof KEYS];
    const known = new Set<Item | undefined>();
    for (const entry of listed) {
      const item = matching(entry, items, key);
      known.add(item);
      for (const { field, value } of factsIn(entry)) {
        const is =
          item === undefined || field === "says"
            ? ""
            : ` (is ${JSON.stringify(item[field])})`;
        count(
          item !== undefined && hasListed(item, field, value),
          `${list}, ${strings(entry[key]).join("")}: ${field} ${value}${is}`,
        );
      }
    }
    unlisted.push(
      ...items
        .filter((item) => !known.has(item))
        .map((item) => `${list}: ${strings(item[key]).join("")}`),
    );
  }

  const skills = profile.skills.flatMap(({ items }) =>
    items.map(normalizeSkill),
  );
  const listedSkills = cv.skills.map(normalizeSkill);
  for (const skill of listedSkills) {
    count(skills.includes(skill), `skills: ${skill}`);
  }
  unlisted.push(
    ...skills
      .filter((skill) => !listedSkills.includes(skill))
      .map((skill) => `skill: ${skill}`),
  );

  const { basics, ...items } = profile;
  const all = sourceWords(strings(items).join("\n"));
  return {
    found,
    missed,
    unlisted,
    said: cv.leaveOut.filter((words) => all.has(words)),
  };
}

export { readCvs, scoreCv };
export type { CvScore, CvToTry, ListedCv };
