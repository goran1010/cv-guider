import { profileForAi } from "./profile-for-ai.ts";
import type { CvDraft } from "./schemas/draft.ts";
import type { Profile } from "./schemas/profile.ts";

export type FactWarningKind =
  "unknown-item" | "duplicate-item" | "unsupported-number" | "unknown-skill";

export interface FactWarning {
  kind: FactWarningKind;
  path: (string | number)[];
  message: string;
}

export interface NumberSource {
  field: "headline" | "summary";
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
// only the year counts: months would make every number up to 12 look supported
const DATE_KEYS = new Set(["startDate", "endDate", "date"]);
// a profile that says "six months" supports a bullet that says "6 months"
const NUMBER_WORDS = new Map(
  [
    ["one", 1],
    ["two", 2],
    ["three", 3],
    ["four", 4],
    ["five", 5],
    ["six", 6],
    ["seven", 7],
    ["eight", 8],
    ["nine", 9],
    ["ten", 10],
    ["eleven", 11],
    ["twelve", 12],
    ["thirteen", 13],
    ["fourteen", 14],
    ["fifteen", 15],
    ["sixteen", 16],
    ["seventeen", 17],
    ["eighteen", 18],
    ["nineteen", 19],
    ["twenty", 20],
    ["thirty", 30],
    ["forty", 40],
    ["fifty", 50],
    ["hundred", 100],
  ].map(([word, value]) => [word, String(value)]),
);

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

function textOf(value: unknown, key?: string): string[] {
  if (typeof value === "string") {
    return [
      key !== undefined && DATE_KEYS.has(key) ? value.slice(0, 4) : value,
    ];
  }
  if (Array.isArray(value)) return value.flatMap((entry) => textOf(entry, key));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([entryKey, entry]) =>
    entryKey === "id" ? [] : textOf(entry, entryKey),
  );
}

function spelledNumbers(text: string): string[] {
  return (text.toLowerCase().match(/\p{L}+/gu) ?? []).flatMap(
    (word) => NUMBER_WORDS.get(word) ?? [],
  );
}

function knownNumbers(texts: string[]): Set<string> {
  return new Set([
    ...texts.flatMap(numberTokens).flatMap(readings),
    ...texts.flatMap(spelledNumbers),
  ]);
}

function hasNumber(known: ReadonlySet<string>, token: string): boolean {
  return readings(token).some((reading) => known.has(reading));
}

// Where each number in the headline and summary comes from. They speak for the whole
// profile, so a number can be real and still be about something else.
export function numberSources(
  draft: Pick<CvDraft, "headline" | "summary">,
  profile: Profile,
): NumberSource[] {
  const { notes, ...lists } = profileForAi(profile);
  const items = Object.values(lists)
    .flat()
    .map((item) => ({ id: item.id, known: knownNumbers(textOf(item)) }));
  const inNotes = knownNumbers([notes]);

  return (["headline", "summary"] as const).flatMap((field) =>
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
export function normalizeSkill(skill: string): string {
  return skill.trim().replace(/\s+/g, " ").toLowerCase();
}

export function factCheck(draft: CvDraft, profile: Profile): FactWarning[] {
  const source = profileForAi(profile);
  const skillNames = source.skills.flatMap(({ items }) => items);
  const warnings: FactWarning[] = [];
  const seen = new Set<string>();

  function unsupported(number: string, path: Path, where: string) {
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
        message: `${id} isn't in the profile`,
      });
    }
    return item;
  }

  for (const { field, number, itemIds, inNotes } of numberSources(
    draft,
    profile,
  )) {
    if (itemIds.length === 0 && !inNotes) {
      unsupported(number, [field], "anywhere in the profile");
    }
  }

  draft.sections.forEach((section, sectionIndex) => {
    if (section.kind === "skills") {
      section.groups.forEach((group, groupIndex) => {
        const path = ["sections", sectionIndex, "groups", groupIndex];
        const found = findItem(group.profileItemId, source.skills, path);
        if (found === undefined) return;
        const known = new Set(found.items.map(normalizeSkill));
        group.items.forEach((skill, skillIndex) => {
          if (!known.has(normalizeSkill(skill))) {
            warnings.push({
              kind: "unknown-skill",
              path: [...path, "items", skillIndex],
              message: `"${skill}" isn't in the profile's "${found.group}" skills`,
            });
          }
        });
      });
      return;
    }
    if (section.kind === "languages") {
      section.items.forEach(({ profileItemId }, itemIndex) => {
        findItem(profileItemId, source.languages, [
          "sections",
          sectionIndex,
          "items",
          itemIndex,
        ]);
      });
      return;
    }
    const items: readonly { id: string }[] = source[section.kind];
    section.items.forEach(({ profileItemId, bullets }, itemIndex) => {
      const path = ["sections", sectionIndex, "items", itemIndex];
      const found = findItem(profileItemId, items, path);
      if (found === undefined) return;
      // skill names may carry versions (WCAG 2.2) that a bullet can repeat
      const known = knownNumbers([...textOf(found), ...skillNames]);
      bullets.forEach((bullet, bulletIndex) => {
        for (const number of numberTokens(bullet)) {
          if (!hasNumber(known, number)) {
            unsupported(
              number,
              [...path, "bullets", bulletIndex],
              "in this item in the profile",
            );
          }
        }
      });
    });
  });

  return warnings;
}
