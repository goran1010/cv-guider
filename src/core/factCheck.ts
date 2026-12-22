import { profileForAi } from "./profileForAi.ts";
import { textOf } from "./profileText.ts";
import { INTRO_FIELDS, type CvIntro, type CvTexts } from "./schemas/draft.ts";
import type { Profile } from "./schemas/profile.ts";

type FactWarningKind =
  "unknown-item" | "duplicate-item" | "unsupported-number" | "unknown-skill";

interface FactWarning {
  kind: FactWarningKind;
  path: (string | number)[];
  message: string;
}

interface NumberSource {
  field: keyof CvIntro;
  number: string;
  // the profile items it appears in
  itemIds: string[];
  inNotes: boolean;
}

type Path = FactWarning["path"];

// a digit right after a letter is part of a name (S3, ES2023, HTML5), not a claim
const NUMBER = /(?<![\p{L}\d.,])\d+(?:[.,]\d+)*/gu;
const ENGLISH = /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$|^\d+(?:\.\d+)?$/;
const EUROPEAN = /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$|^\d+(?:,\d+)?$/;
// a profile that says "six months" supports a bullet that says "6 months"
const NUMBER_WORDS = new Map([
  ["one", "1"],
  ["two", "2"],
  ["three", "3"],
  ["four", "4"],
  ["five", "5"],
  ["six", "6"],
  ["seven", "7"],
  ["eight", "8"],
  ["nine", "9"],
  ["ten", "10"],
  ["eleven", "11"],
  ["twelve", "12"],
  ["thirteen", "13"],
  ["fourteen", "14"],
  ["fifteen", "15"],
  ["sixteen", "16"],
  ["seventeen", "17"],
  ["eighteen", "18"],
  ["nineteen", "19"],
  ["twenty", "20"],
  ["thirty", "30"],
  ["forty", "40"],
  ["fifty", "50"],
  ["hundred", "100"],
]);

// "1,200" is 1200 in English and 1.2 in much of Europe; a match on either reading counts
function readings(token: string): string[] {
  const values: string[] = [];
  if (ENGLISH.test(token)) {
    values.push(String(Number(token.replaceAll(",", ""))));
  }
  if (EUROPEAN.test(token)) {
    values.push(String(Number(token.replaceAll(".", "").replace(",", "."))));
  }
  return values.length > 0 ? values : [token];
}

function numberTokens(text: string): string[] {
  return [...new Set(text.match(NUMBER))];
}

function spelledNumbers(text: string): string[] {
  const numbers: string[] = [];
  for (const word of text.toLowerCase().match(/\p{L}+/gu) ?? []) {
    const number = NUMBER_WORDS.get(word);
    if (number !== undefined) numbers.push(number);
  }
  return numbers;
}

function knownNumbers(texts: string[]): Set<string> {
  return new Set([
    ...texts.flatMap(numberTokens).flatMap(readings),
    ...texts.flatMap(spelledNumbers),
  ]);
}

// "3 years 10 months" backs a 3, but it mustn't back "10 years"
function leadingNumber(length = ""): string[] {
  return numberTokens(length).slice(0, 1);
}

function hasNumber(known: ReadonlySet<string>, token: string): boolean {
  return readings(token).some((reading) => known.has(reading));
}

// Where each number in the headline and summary comes from. They speak for the whole
// profile, so a number can be real and still be about something else.
function numberSources(
  draft: CvIntro,
  profile: Profile,
  now = new Date(),
): NumberSource[] {
  const { notes, ...lists } = profileForAi(profile, now);
  const items = Object.values(lists)
    .flat()
    .map((item) => ({
      id: item.id,
      known: knownNumbers([
        ...textOf(item),
        ...leadingNumber("length" in item ? item.length : undefined),
      ]),
    }));
  const inNotes = knownNumbers([notes]);

  return INTRO_FIELDS.flatMap((field) =>
    numberTokens(draft[field] ?? "").map((number) => ({
      field,
      number,
      itemIds: items
        .filter(({ known }) => hasNumber(known, number))
        .map(({ id }) => id),
      inNotes: hasNumber(inNotes, number),
    })),
  );
}

// skill names match ignoring case and spacing
function normalizeSkill(skill: string): string {
  return skill.trim().replace(/\s+/g, " ").toLowerCase();
}

function factCheck(
  draft: CvTexts,
  profile: Profile,
  now = new Date(),
): FactWarning[] {
  const source = profileForAi(profile, now);
  const skillNames = source.skills.flatMap(({ items }) => items);
  const warnings: FactWarning[] = [];
  const seen = new Set<string>();

  function unsupported(number: string, path: Path, where: string): void {
    warnings.push({
      kind: "unsupported-number",
      path,
      message: `The number ${number} doesn't appear ${where}`,
    });
  }

  function findItem<Item extends { id: string }>(
    id: string,
    items: readonly Item[],
    path: Path,
  ): Item | undefined {
    if (seen.has(id)) {
      warnings.push({
        kind: "duplicate-item",
        path: [...path, "profileItemId"],
        message: `${id} appears more than once in the draft`,
      });
    }
    seen.add(id);
    const item = items.find((candidate) => candidate.id === id);
    if (item === undefined) {
      warnings.push({
        kind: "unknown-item",
        path: [...path, "profileItemId"],
        message: `${id} isn't in your info`,
      });
    }
    return item;
  }

  for (const { field, number, itemIds, inNotes } of numberSources(
    draft,
    profile,
    now,
  )) {
    if (itemIds.length === 0 && !inNotes) {
      unsupported(number, [field], "anywhere in your info");
    }
  }

  for (const [sectionIndex, section] of draft.sections.entries()) {
    if (section.kind === "skills") {
      for (const [groupIndex, group] of section.groups.entries()) {
        const path = ["sections", sectionIndex, "groups", groupIndex];
        const found = findItem(group.profileItemId, source.skills, path);
        if (found === undefined) continue;
        const known = new Set(found.items.map(normalizeSkill));
        for (const [skillIndex, skill] of group.items.entries()) {
          if (!known.has(normalizeSkill(skill))) {
            warnings.push({
              kind: "unknown-skill",
              path: [...path, "items", skillIndex],
              message: `"${skill}" isn't in the "${found.group}" skills in your info`,
            });
          }
        }
      }
    } else if (section.kind === "languages") {
      for (const [itemIndex, { profileItemId }] of section.items.entries()) {
        const path = ["sections", sectionIndex, "items", itemIndex];
        findItem(profileItemId, source.languages, path);
      }
    } else {
      const items: readonly { id: string }[] = source[section.kind];
      for (const [itemIndex, item] of section.items.entries()) {
        const path = ["sections", sectionIndex, "items", itemIndex];
        const found = findItem(item.profileItemId, items, path);
        if (found === undefined) continue;
        // skill names may carry versions (WCAG 2.2) that a bullet can repeat
        const known = knownNumbers([...textOf(found), ...skillNames]);
        for (const [bulletIndex, bullet] of item.bullets.entries()) {
          for (const number of numberTokens(bullet)) {
            if (!hasNumber(known, number)) {
              unsupported(
                number,
                [...path, "bullets", bulletIndex],
                "in this item in your info",
              );
            }
          }
        }
      }
    }
  }

  return warnings;
}

export { factCheck, normalizeSkill, numberSources };
export type { FactWarning, FactWarningKind, NumberSource };
