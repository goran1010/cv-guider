import { normalizeSkill } from "../factCheck.ts";
import { idsIn, replaceIds } from "../id.ts";
import { profileForAi } from "../profileForAi.ts";
import { profileItemNames } from "../profileItems.ts";
import { textOf } from "../profileText.ts";
import { INTRO_FIELDS, type CvIntro } from "../schemas/draft.ts";
import type { Guideline } from "../schemas/guideline.ts";
import type { CvPreferences } from "../schemas/preferences.ts";
import type { Profile } from "../schemas/profile.ts";
import { strengthOf } from "./guidelineStrength.ts";
import {
  generateWireSchema,
  proposeApproachWireSchema,
  reviseIntroWireSchema,
  reviseSectionWireSchema,
  SETTLING_PREFERENCES,
  type ProposeApproachWire,
  type SectionWire,
} from "./wire.ts";

// The wire schemas check a reply on its own. These check it against what was sent, such as
// whether an ID belongs to something, so a made-up one goes back to the model on the retry.

type Path = (string | number)[];

interface Sent {
  profile: Profile;
  guidelines: readonly Guideline[];
  preferences: CvPreferences;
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

// the person's own words, in lower case: those of the profile and the preferences, and
// what they wrote besides, but not the job description
function ownTextOf(
  {
    profile,
    preferences: { jobDescription: _, ...preferences },
  }: Pick<Sent, "profile" | "preferences">,
  ...alsoOwn: unknown[]
): string {
  return textOf([profileForAi(profile), preferences, ...alsoOwn])
    .join("\n")
    .toLowerCase();
}

// The words a job description asks applicants to write, in text where nobody but the ad
// wants them: the person's own words are fine.
function askedWordsIn(
  requests: ProposeApproachWire["requestsToApplicants"],
  text: string,
  ownText: string,
): string[] {
  const found: string[] = [];
  for (const { exactWords } of requests) {
    const words = exactWords?.trim() ?? "";
    if (words === "") continue;
    if (!text.toLowerCase().includes(words.toLowerCase())) continue;
    if (ownText.includes(words.toLowerCase())) continue;
    found.push(words);
  }
  return found;
}

function askedWords(words: string, text: string, path: Path) {
  return {
    code: "custom" as const,
    message: `"${words}" is something the job description asks applicants to write. The person decides on that: leave it out`,
    path,
    input: text,
  };
}

type WireConflict = ProposeApproachWire["conflicts"][number];

function settlingPreference(
  winner: string,
): (typeof SETTLING_PREFERENCES)[number] | undefined {
  return SETTLING_PREFERENCES.find((name) => name === winner);
}

function isOpen(
  preference: (typeof SETTLING_PREFERENCES)[number],
  preferences: CvPreferences,
): boolean {
  const value = preferences[preference];
  return value === undefined || value === "auto";
}

// Models also list a guideline that nothing disagrees with: it wins against nothing, or
// against a preference the person left open.
function isDisagreement(
  { guidelines, winner }: WireConflict,
  preferences: CvPreferences,
): boolean {
  if (guidelines.length > 1) return true;
  const preference = settlingPreference(winner);
  return preference !== undefined && !isOpen(preference, preferences);
}

// Models argue for the advice they find better, which isn't theirs to decide.
function winnerProblem(
  winner: string,
  involved: readonly Guideline[],
  preferences: CvPreferences,
): string | undefined {
  const preference = settlingPreference(winner);
  if (preference !== undefined) {
    return isOpen(preference, preferences)
      ? `The person left "${preference}" open, so it settles nothing: the guideline from the stronger group wins`
      : undefined;
  }
  const named = involved.find(({ id }) => id === winner);
  if (named === undefined) {
    return `Must be one of this conflict's guidelines, or one of ${SETTLING_PREFERENCES.join(", ")}`;
  }
  const stronger = involved.find(
    (guideline) => strengthOf(guideline) > strengthOf(named),
  );
  return stronger === undefined
    ? undefined
    : `"${stronger.text}" is from a stronger group than "${named.text}", so it wins. Suggest following it, and let the recommendations follow it too`;
}

function proposeApproachSchemaFor({ profile, guidelines, preferences }: Sent) {
  const items = profileItemNames(profile);
  const ownText = ownTextOf({ profile, preferences });
  const sent = guidelineNames(guidelines);

  return proposeApproachWireSchema.check((ctx) => {
    const { requestsToApplicants, recommendations, conflicts, missingInfo } =
      ctx.value;

    function checkGuidelines(ids: string[], path: Path) {
      for (const [index, id] of ids.entries()) {
        if (!sent.has(id)) {
          ctx.issues.push(unknownId("guideline", id, [...path, index]));
        }
      }
    }

    function checkText(text: string, path: Path) {
      for (const id of idsIn(text)) {
        if (!sent.has(id) && !items.has(id)) {
          ctx.issues.push(unknownId("guideline or item", id, path));
        }
      }
    }

    for (const [index, { basis, text }] of recommendations.entries()) {
      const path = ["recommendations", index];
      checkGuidelines(basis.guidelineIds, [...path, "basis", "guidelineIds"]);
      checkText(text, [...path, "text"]);
      for (const words of askedWordsIn(requestsToApplicants, text, ownText)) {
        ctx.issues.push(askedWords(words, text, [...path, "text"]));
      }
    }
    for (const [index, conflict] of conflicts.entries()) {
      // left out of the plan, so not worth another request
      if (!isDisagreement(conflict, preferences)) continue;
      const { description, winner, suggestion } = conflict;
      const guidelineIds = conflict.guidelines.map(({ id }) => id);
      const path = ["conflicts", index];
      checkGuidelines(guidelineIds, [...path, "guidelines"]);
      const problem = winnerProblem(
        winner,
        guidelines.filter(({ id }) => guidelineIds.includes(id)),
        preferences,
      );
      if (problem !== undefined) {
        ctx.issues.push({
          code: "custom",
          message: problem,
          path: [...path, "winner"],
          input: winner,
        });
      }
      checkText(description, [...path, "description"]);
      checkText(suggestion, [...path, "suggestion"]);
    }
    for (const [index, { profileItemId, question }] of missingInfo.entries()) {
      const path = ["missingInfo", index];
      if (profileItemId !== null && !items.has(profileItemId)) {
        ctx.issues.push(
          unknownId("profile item", profileItemId, [...path, "profileItemId"]),
        );
      }
      checkText(question, [...path, "question"]);
    }
  });
}

function withoutAgreements(
  wire: ProposeApproachWire,
  preferences: CvPreferences,
): ProposeApproachWire {
  return {
    ...wire,
    conflicts: wire.conflicts.filter((conflict) =>
      isDisagreement(conflict, preferences),
    ),
  };
}

// Models cite IDs in their texts even when told not to; a person reads the names.
function withNamesForIds(
  wire: ProposeApproachWire,
  { profile, guidelines }: Pick<Sent, "profile" | "guidelines">,
): ProposeApproachWire {
  const names = new Map([
    ...profileItemNames(profile),
    ...guidelineNames(guidelines),
  ]);
  function named(text: string): string {
    return replaceIds(text, names);
  }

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

function generateSchemaFor({
  profile,
  preferences,
}: Pick<Sent, "profile" | "preferences">) {
  const items = profileItemNames(profile);
  const ownText = ownTextOf({ profile, preferences });

  return generateWireSchema.check((ctx) => {
    const { requestsToApplicants, sections, headline, summary } = ctx.value;

    function checkText(text: string | null, path: Path) {
      if (text === null) return;
      for (const words of askedWordsIn(requestsToApplicants, text, ownText)) {
        ctx.issues.push(askedWords(words, text, path));
      }
    }

    checkText(headline, ["headline"]);
    checkText(summary, ["summary"]);
    for (const [sectionIndex, section] of sections.entries()) {
      for (const [
        itemIndex,
        { profileItemId, bullets },
      ] of section.items.entries()) {
        const path = ["sections", sectionIndex, "items", itemIndex];
        if (!items.has(profileItemId)) {
          ctx.issues.push(
            unknownId("profile item", profileItemId, [
              ...path,
              "profileItemId",
            ]),
          );
        }
        for (const [bulletIndex, bullet] of bullets.entries()) {
          checkText(bullet, [...path, "bullets", bulletIndex]);
        }
      }
    }
  });
}

interface IntroRequest extends Pick<Sent, "profile" | "preferences"> {
  intro: CvIntro;
  instruction: string;
}

function reviseIntroSchemaFor({
  intro: before,
  instruction,
  ...sent
}: IntroRequest) {
  const ownText = ownTextOf(sent, instruction, before);

  return reviseIntroWireSchema.check((ctx) => {
    for (const field of INTRO_FIELDS) {
      const text = ctx.value[field];
      if (text === null || !ctx.value.textsToChange.includes(field)) continue;
      const asked = askedWordsIn(ctx.value.requestsToApplicants, text, ownText);
      for (const words of asked) {
        ctx.issues.push(askedWords(words, text, [field]));
      }
    }
  });
}

interface RevisionRequest {
  section: SectionWire;
  instruction: string;
}

function reviseSectionSchemaFor(
  sent: Pick<Sent, "profile" | "preferences">,
  { section: before, instruction }: RevisionRequest,
) {
  const ids = new Set(before.items.map(({ profileItemId }) => profileItemId));
  const skills = new Set(
    sent.profile.skills
      .filter(({ id }) => ids.has(id))
      .flatMap(({ items }) => items.map(normalizeSkill)),
  );
  const ownText = ownTextOf(sent, instruction, before);

  return reviseSectionWireSchema.check((ctx) => {
    const { requestsToApplicants, section } = ctx.value;

    function report(message: string, path: Path, input: unknown) {
      ctx.issues.push({
        code: "custom",
        message,
        path: ["section", ...path],
        input,
      });
    }

    if (section.kind !== before.kind) {
      report(
        `It's a ${before.kind} section, so this must be "${before.kind}"`,
        ["kind"],
        section.kind,
      );
    }
    const isEmpty =
      section.kind === "skills"
        ? section.items.every(({ skillNames }) => skillNames.length === 0)
        : section.items.length === 0;
    if (isEmpty) {
      report("Something must stay in the section", ["items"], section.items);
    }
    for (const [itemIndex, item] of section.items.entries()) {
      const { profileItemId, bullets, skillNames } = item;
      const path = ["items", itemIndex];
      for (const [skillIndex, skill] of skillNames.entries()) {
        if (!skills.has(normalizeSkill(skill))) {
          report(
            `"${skill}" isn't in the profile's skills: leave it out, and say so in notFollowed if the instruction asks for it`,
            [...path, "skillNames", skillIndex],
            skill,
          );
        }
      }
      if (!ids.has(profileItemId)) {
        report(
          `The section has no item with the ID "${profileItemId}"`,
          [...path, "profileItemId"],
          profileItemId,
        );
      }
      for (const [bulletIndex, bullet] of bullets.entries()) {
        for (const words of askedWordsIn(
          requestsToApplicants,
          bullet,
          ownText,
        )) {
          ctx.issues.push(
            askedWords(words, bullet, [
              "section",
              ...path,
              "bullets",
              bulletIndex,
            ]),
          );
        }
      }
    }
  });
}

type SkillItem = SectionWire["items"][number];

function inTheirGroups(
  items: readonly SkillItem[],
  groups: Profile["skills"],
): SkillItem[] {
  const picked = new Map<string, Set<string>>();

  function pick(groupId: string, skill: string) {
    const skills = picked.get(groupId) ?? new Set<string>();
    skills.add(skill);
    picked.set(groupId, skills);
  }

  for (const { profileItemId, skillNames } of items) {
    const itsOwnFirst = [
      ...groups.filter((group) => group.id === profileItemId),
      ...groups.filter((group) => group.id !== profileItemId),
    ];
    for (const skill of skillNames) {
      const same = normalizeSkill(skill);
      const home = itsOwnFirst.find((group) =>
        group.items.some((other) => normalizeSkill(other) === same),
      );
      const asInProfile = home?.items.find(
        (other) => normalizeSkill(other) === same,
      );
      pick(home?.id ?? profileItemId, asInProfile ?? skill);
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
function withSkillsInTheirGroups(
  section: SectionWire,
  groups: Profile["skills"],
): SectionWire {
  return section.kind === "skills"
    ? { ...section, items: inTheirGroups(section.items, groups) }
    : section;
}

// The prompts ask for each item at most once; where a reply repeats one, the first stays.
function withoutRepeats(
  section: SectionWire,
  seen = new Set<string>(),
): SectionWire {
  const items: SectionWire["items"] = [];
  for (const item of section.items) {
    if (seen.has(item.profileItemId)) continue;
    seen.add(item.profileItemId);
    items.push(item);
  }
  return { ...section, items };
}

export {
  generateSchemaFor,
  proposeApproachSchemaFor,
  reviseIntroSchemaFor,
  reviseSectionSchemaFor,
  withNamesForIds,
  withoutAgreements,
  withoutRepeats,
  withSkillsInTheirGroups,
};
export type { RevisionRequest };
