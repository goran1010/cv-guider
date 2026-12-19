import { normalizeSkill } from "../fact-check.ts";
import { idsIn, replaceIds } from "../id.ts";
import { profileItemNames } from "../profile-items.ts";
import type { Guideline } from "../schemas/guideline.ts";
import type { Profile } from "../schemas/profile.ts";
import {
  generateWireSchema,
  proposeApproachWireSchema,
  type GenerateWire,
  type ProposeApproachWire,
} from "./wire.ts";

// The wire schemas check a reply on its own. These check it against what was sent, such as
// whether an ID belongs to something, so a made-up one goes back to the model on the retry.

type Path = (string | number)[];

interface Sent {
  profile: Profile;
  guidelines: readonly Guideline[];
}

function unknownId(what: string, id: string, path: Path) {
  return {
    code: "custom" as const,
    message: `No ${what} in the input has the ID "${id}"`,
    path,
    input: id,
  };
}

function guidelineNames(guidelines: readonly Guideline[]): Map<string, string> {
  return new Map(
    guidelines
      .filter(({ enabled }) => enabled)
      .map(({ id, text }) => [id, `"${text}"`]),
  );
}

export function proposeApproachSchemaFor({ profile, guidelines }: Sent) {
  const items = profileItemNames(profile);
  const sent = guidelineNames(guidelines);

  return proposeApproachWireSchema.check((ctx) => {
    const { requestsToApplicants, recommendations, conflicts, missingInfo } =
      ctx.value;
    const askedWords = requestsToApplicants
      .map(({ exactWords }) => exactWords?.trim() ?? "")
      .filter((words) => words !== "");
    const checkGuidelines = (ids: string[], path: Path) => {
      ids.forEach((id, index) => {
        if (!sent.has(id)) {
          ctx.issues.push(unknownId("guideline", id, [...path, index]));
        }
      });
    };
    const checkText = (text: string, path: Path) => {
      for (const id of idsIn(text)) {
        if (!sent.has(id) && !items.has(id)) {
          ctx.issues.push(unknownId("guideline or item", id, path));
        }
      }
    };
    recommendations.forEach(({ basis, text }, index) => {
      const path = ["recommendations", index];
      checkGuidelines(basis.guidelineIds, [...path, "basis", "guidelineIds"]);
      checkText(text, [...path, "text"]);
      for (const word of askedWords) {
        if (text.toLowerCase().includes(word.toLowerCase())) {
          ctx.issues.push({
            code: "custom",
            message: `"${word}" is something the job description asks applicants to write. The person decides on that: leave it out of the recommendations`,
            path: [...path, "text"],
            input: text,
          });
        }
      }
    });
    conflicts.forEach(({ guidelineIds, description, suggestion }, index) => {
      const path = ["conflicts", index];
      checkGuidelines(guidelineIds, [...path, "guidelineIds"]);
      checkText(description, [...path, "description"]);
      checkText(suggestion, [...path, "suggestion"]);
    });
    missingInfo.forEach(({ profileItemId, question }, index) => {
      const path = ["missingInfo", index];
      if (profileItemId !== null && !items.has(profileItemId)) {
        ctx.issues.push(
          unknownId("profile item", profileItemId, [...path, "profileItemId"]),
        );
      }
      checkText(question, [...path, "question"]);
    });
  });
}

// Models cite IDs in their texts even when told not to; a person reads the names.
export function withNamesForIds(
  wire: ProposeApproachWire,
  { profile, guidelines }: Sent,
): ProposeApproachWire {
  const names = new Map([
    ...profileItemNames(profile),
    ...guidelineNames(guidelines),
  ]);
  const named = (text: string) => replaceIds(text, names);
  return {
    ...wire,
    recommendations: wire.recommendations.map((recommendation) => ({
      ...recommendation,
      text: named(recommendation.text),
    })),
    conflicts: wire.conflicts.map((conflict) => ({
      ...conflict,
      description: named(conflict.description),
      suggestion: named(conflict.suggestion),
    })),
    missingInfo: wire.missingInfo.map((entry) => ({
      ...entry,
      question: named(entry.question),
    })),
  };
}

export function generateSchemaFor(profile: Profile) {
  const items = profileItemNames(profile);
  return generateWireSchema.check((ctx) => {
    ctx.value.sections.forEach((section, sectionIndex) => {
      section.items.forEach(({ profileItemId }, itemIndex) => {
        if (!items.has(profileItemId)) {
          ctx.issues.push(
            unknownId("profile item", profileItemId, [
              "sections",
              sectionIndex,
              "items",
              itemIndex,
              "profileItemId",
            ]),
          );
        }
      });
    });
  });
}

type SkillItem = GenerateWire["sections"][number]["items"][number];

function inTheirGroups(
  items: readonly SkillItem[],
  groups: Profile["skills"],
): SkillItem[] {
  const picked = new Map<string, Set<string>>();
  const pick = (groupId: string, skill: string) => {
    picked.set(groupId, (picked.get(groupId) ?? new Set()).add(skill));
  };
  for (const { profileItemId, skillNames } of items) {
    const itsOwnFirst = groups.toSorted(
      (a, b) => Number(b.id === profileItemId) - Number(a.id === profileItemId),
    );
    for (const skill of skillNames) {
      const isIt = (other: string) =>
        normalizeSkill(other) === normalizeSkill(skill);
      const home = itsOwnFirst.find((group) => group.items.some(isIt));
      pick(home?.id ?? profileItemId, home?.items.find(isIt) ?? skill);
    }
  }
  return [...picked].map(([profileItemId, skills]) => ({
    profileItemId,
    bullets: [],
    skillNames: [...skills],
  }));
}

// Models list skills of several groups under one. Which group a skill is in is the
// profile's to say, so it's put right here; a skill the profile doesn't have stays where
// it is, for the fact check to report.
export function withSkillsInTheirGroups(
  wire: GenerateWire,
  profile: Profile,
): GenerateWire {
  return {
    ...wire,
    sections: wire.sections.map((section) =>
      section.kind === "skills"
        ? { ...section, items: inTheirGroups(section.items, profile.skills) }
        : section,
    ),
  };
}
