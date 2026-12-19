import { SECTION_ITEM_PREFIXES } from "../schemas/draft.ts";
import type { Guideline } from "../schemas/guideline.ts";
import type { Profile } from "../schemas/profile.ts";
import { generateWireSchema, proposeApproachWireSchema } from "./wire.ts";

// The wire schemas check that an ID is well formed. These also check that it belongs to
// something that was sent, so a made-up one goes back to the model on the retry.

type Path = (string | number)[];

function unknownId(what: string, id: string, path: Path) {
  return {
    code: "custom" as const,
    message: `No ${what} in the input has the ID "${id}"`,
    path,
    input: id,
  };
}

function profileItemIds(profile: Profile): Set<string> {
  return new Set(
    Object.keys(SECTION_ITEM_PREFIXES).flatMap((kind) =>
      profile[kind as keyof typeof SECTION_ITEM_PREFIXES].map(({ id }) => id),
    ),
  );
}

export function proposeApproachSchemaFor({
  profile,
  guidelines,
}: {
  profile: Profile;
  guidelines: readonly Guideline[];
}) {
  const items = profileItemIds(profile);
  const sent = new Set(
    guidelines.filter(({ enabled }) => enabled).map(({ id }) => id),
  );

  return proposeApproachWireSchema.check((ctx) => {
    const { recommendations, conflicts, missingInfo } = ctx.value;
    const checkGuidelines = (ids: string[], path: Path) => {
      ids.forEach((id, index) => {
        if (!sent.has(id)) {
          ctx.issues.push(unknownId("guideline", id, [...path, index]));
        }
      });
    };
    recommendations.forEach(({ basis }, index) => {
      checkGuidelines(basis.guidelineIds, [
        "recommendations",
        index,
        "basis",
        "guidelineIds",
      ]);
    });
    conflicts.forEach(({ guidelineIds }, index) => {
      checkGuidelines(guidelineIds, ["conflicts", index, "guidelineIds"]);
    });
    missingInfo.forEach(({ profileItemId }, index) => {
      if (profileItemId !== null && !items.has(profileItemId)) {
        ctx.issues.push(
          unknownId("profile item", profileItemId, [
            "missingInfo",
            index,
            "profileItemId",
          ]),
        );
      }
    });
  });
}

export function generateSchemaFor(profile: Profile) {
  const items = profileItemIds(profile);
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
