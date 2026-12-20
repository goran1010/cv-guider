import { normalizeSkill } from "../fact-check.ts";
import type { Profile, ProfileBasics, SkillGroup } from "../schemas/profile.ts";

export type BasicsText = Exclude<keyof ProfileBasics, "links" | "photo">;

export interface ImportChoice {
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

const nameIn = (item: object, keys: readonly string[]) =>
  JSON.stringify(
    keys.map((key) => sameText(String((item as Record<string, unknown>)[key]))),
  );

// the IDs of the found items that the profile has under the same name
export function itemsInProfile(profile: Profile, found: Profile): Set<string> {
  const kinds = Object.keys(NAMED_BY) as (keyof typeof NAMED_BY)[];
  return new Set(
    kinds.flatMap((kind) => {
      const keys = NAMED_BY[kind];
      const known = new Set(profile[kind].map((item) => nameIn(item, keys)));
      return found[kind]
        .filter((item) => known.has(nameIn(item, keys)))
        .map(({ id }) => id);
    }),
  );
}

// the found groups with only the skills that no group of the profile has
export function skillsToAdd(profile: Profile, found: Profile): SkillGroup[] {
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
  return added.reduce<SkillGroup[]>(
    (current, group) => {
      const index = current.findIndex(
        (other) => sameText(other.group) === sameText(group.group),
      );
      return index === -1
        ? [...current, group]
        : current.map((other, place) =>
            place === index
              ? { ...other, items: [...other.items, ...group.items] }
              : other,
          );
    },
    [...groups],
  );
}

// Adds what the person chose after everything that's there. Only a chosen name, email
// and the like takes the place of another.
export function takeIn(
  profile: Profile,
  found: Profile,
  { basics, links, itemIds, notes }: ImportChoice,
): Profile {
  const chosen = <Item extends { id: string }>(items: readonly Item[]) =>
    items.filter(({ id }) => itemIds.has(id));
  return {
    basics: {
      ...profile.basics,
      ...Object.fromEntries(
        [...basics].flatMap((key) => {
          const value = found.basics[key];
          return value === undefined ? [] : [[key, value]];
        }),
      ),
      links: [
        ...profile.basics.links,
        ...found.basics.links.filter(({ url }) => links.has(url)),
      ],
    },
    work: [...profile.work, ...chosen(found.work)],
    projects: [...profile.projects, ...chosen(found.projects)],
    education: [...profile.education, ...chosen(found.education)],
    certificates: [...profile.certificates, ...chosen(found.certificates)],
    awards: [...profile.awards, ...chosen(found.awards)],
    volunteer: [...profile.volunteer, ...chosen(found.volunteer)],
    languages: [...profile.languages, ...chosen(found.languages)],
    skills: withSkills(profile.skills, chosen(skillsToAdd(profile, found))),
    notes: [profile.notes.trimEnd(), ...notes]
      .filter((text) => text !== "")
      .join("\n\n"),
  };
}
