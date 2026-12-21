import { normalizeSkill } from "../factCheck.ts";
import type { Profile, ProfileBasics, SkillGroup } from "../schemas/profile.ts";

type BasicsText = Exclude<keyof ProfileBasics, "links" | "photo">;

interface ImportChoice {
  basics: ReadonlySet<BasicsText>;
  // by address
  links: ReadonlySet<string>;
  // of everything else that was found
  itemIds: ReadonlySet<string>;
  // texts for the notes
  notes: readonly string[];
}

const sameText = normalizeSkill;

// what tells one item from another of its kind
const NAMED_BY = {
  work: ["organization", "role"],
  projects: ["name"],
  education: ["institution", "qualification"],
  certificates: ["name"],
  awards: ["title"],
  volunteer: ["organization", "role"],
  languages: ["language"],
} as const satisfies Partial<Record<keyof Profile, readonly string[]>>;

function nameIn(item: object, keys: readonly string[]): string {
  const values = keys.map((key) =>
    sameText(String((item as Record<string, unknown>)[key])),
  );
  return JSON.stringify(values);
}

// the IDs of the found items that the profile has under the same name
function itemsInProfile(profile: Profile, found: Profile): Set<string> {
  const ids = new Set<string>();
  const kinds = Object.keys(NAMED_BY) as (keyof typeof NAMED_BY)[];
  for (const kind of kinds) {
    const keys = NAMED_BY[kind];
    const known = new Set(profile[kind].map((item) => nameIn(item, keys)));
    for (const item of found[kind]) {
      if (known.has(nameIn(item, keys))) ids.add(item.id);
    }
  }
  return ids;
}

// the found groups with only the skills that no group of the profile has
function skillsToAdd(profile: Profile, found: Profile): SkillGroup[] {
  const known = new Set(
    profile.skills.flatMap(({ items }) => items.map(sameText)),
  );
  return found.skills
    .map((group) => ({
      ...group,
      items: group.items.filter((skill) => !known.has(sameText(skill))),
    }))
    .filter(({ items }) => items.length > 0);
}

function withSkills(
  groups: readonly SkillGroup[],
  added: readonly SkillGroup[],
): SkillGroup[] {
  const merged = groups.map((group) => ({ ...group, items: [...group.items] }));
  for (const group of added) {
    const same = merged.find(
      (other) => sameText(other.group) === sameText(group.group),
    );
    if (same === undefined) {
      merged.push({ ...group, items: [...group.items] });
    } else {
      same.items.push(...group.items);
    }
  }
  return merged;
}

function chosen<Item extends { id: string }>(
  items: readonly Item[],
  itemIds: ReadonlySet<string>,
): Item[] {
  return items.filter(({ id }) => itemIds.has(id));
}

// Adds what the person chose after everything that's there. Only a chosen name, email
// and the like takes the place of another.
function takeIn(
  profile: Profile,
  found: Profile,
  { basics, links, itemIds, notes }: ImportChoice,
): Profile {
  const newBasics: ProfileBasics = {
    ...profile.basics,
    links: [
      ...profile.basics.links,
      ...found.basics.links.filter(({ url }) => links.has(url)),
    ],
  };
  for (const key of basics) {
    const value = found.basics[key];
    if (value !== undefined) newBasics[key] = value;
  }

  return {
    basics: newBasics,
    work: [...profile.work, ...chosen(found.work, itemIds)],
    projects: [...profile.projects, ...chosen(found.projects, itemIds)],
    education: [...profile.education, ...chosen(found.education, itemIds)],
    certificates: [
      ...profile.certificates,
      ...chosen(found.certificates, itemIds),
    ],
    awards: [...profile.awards, ...chosen(found.awards, itemIds)],
    volunteer: [...profile.volunteer, ...chosen(found.volunteer, itemIds)],
    languages: [...profile.languages, ...chosen(found.languages, itemIds)],
    skills: withSkills(
      profile.skills,
      chosen(skillsToAdd(profile, found), itemIds),
    ),
    notes: [profile.notes.trimEnd(), ...notes]
      .filter((text) => text !== "")
      .join("\n\n"),
  };
}

export { itemsInProfile, skillsToAdd, takeIn };
export type { BasicsText, ImportChoice };
