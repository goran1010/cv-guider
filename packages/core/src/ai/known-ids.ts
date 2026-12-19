import { idsIn, replaceIds } from "../id.ts";
import { profileItemNames } from "../profile-items.ts";
import type { Guideline } from "../schemas/guideline.ts";
import type { Profile } from "../schemas/profile.ts";
import {
  generateWireSchema,
  proposeApproachWireSchema,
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
