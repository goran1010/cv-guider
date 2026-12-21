import { newId } from "../id.ts";
import { cvApproachSchema, type CvApproach } from "../schemas/approach.ts";
import {
  cvDraftSchema,
  type CvDraft,
  type DraftSection,
} from "../schemas/draft.ts";
import { guidelineSchema, type Guideline } from "../schemas/guideline.ts";
import { resourceSchema, type Resource } from "../schemas/resource.ts";
import type {
  AnalyzeResourceWire,
  GenerateWire,
  ProposeApproachWire,
  SectionWire,
} from "./wire.ts";

// Turns parsed AI output into storage shapes. The wire schemas already enforce the
// rules, so the storage parse at the end of each function only guards against
// mapping mistakes.

function presentText(value: string | null): string | null {
  return value === null || value.trim() === "" ? null : value;
}

function fromAnalyzeResourceWire(
  resource: Resource,
  wire: AnalyzeResourceWire,
  now = new Date().toISOString(),
): { resource: Resource; guidelines: Guideline[] } {
  const { error: _, ...previous } = resource;
  const analyzed = resourceSchema.parse({
    ...previous,
    summary: wire.summary,
    ignored: wire.ignored,
    status: "analyzed",
    analyzedAt: now,
  } satisfies Resource);

  const guidelines = wire.guidelines.map(
    ({ quote, text, category, caveat, mayBeOutOfDate }) => {
      const presentQuote = presentText(quote);
      const presentCaveat = presentText(caveat);
      const guideline: Guideline = {
        id: newId("gl"),
        origin: "extracted",
        resourceId: resource.id,
        text,
        category,
        enabled: presentCaveat === null || !mayBeOutOfDate,
      };
      if (presentQuote !== null) guideline.quote = presentQuote;
      if (presentCaveat !== null) guideline.caveat = presentCaveat;
      return guidelineSchema.parse(guideline);
    },
  );

  return { resource: analyzed, guidelines };
}

function toQuestion({
  request,
  exactWords,
}: ProposeApproachWire["requestsToApplicants"][number]): string {
  const words = presentText(exactWords);
  const named =
    words === null || request.includes(words)
      ? request
      : `${request} (${words})`;
  return `The job description asks applicants: "${named}" Do you want to do that? If so, add it to this CV's instructions.`;
}

function fromProposeApproachWire(
  wire: ProposeApproachWire,
  now = new Date().toISOString(),
): CvApproach {
  const recommendations = wire.recommendations.map(({ basis, text }) => ({
    id: newId("rec"),
    text,
    basis,
    decision: "pending" as const,
  }));
  const missingInfo: CvApproach["missingInfo"] = [];
  for (const request of wire.requestsToApplicants) {
    missingInfo.push({ question: toQuestion(request) });
  }
  for (const { profileItemId, question } of wire.missingInfo) {
    if (profileItemId === null) {
      missingInfo.push({ question });
    } else {
      missingInfo.push({ question, profileItemId });
    }
  }
  return cvApproachSchema.parse({
    recommendations,
    conflicts: wire.conflicts.map(
      ({ guidelines, description, suggestion }) => ({
        guidelineIds: guidelines.map(({ id }) => id),
        description,
        suggestion,
      }),
    ),
    missingInfo,
    createdAt: now,
  } satisfies CvApproach);
}

function fromSectionWire({ kind, title, items }: SectionWire): DraftSection {
  let section: DraftSection;
  if (kind === "skills") {
    section = {
      kind,
      groups: items.map(({ profileItemId, skillNames }) => ({
        profileItemId,
        items: skillNames,
      })),
    };
  } else if (kind === "languages") {
    section = {
      kind,
      items: items.map(({ profileItemId }) => ({ profileItemId })),
    };
  } else {
    section = {
      kind,
      items: items.map(({ profileItemId, bullets }) => ({
        profileItemId,
        bullets,
      })),
    };
  }
  const presentTitle = presentText(title);
  if (presentTitle !== null) section.title = presentTitle;
  return section;
}

function toSectionWire(section: DraftSection): SectionWire {
  const title = section.title ?? null;
  switch (section.kind) {
    case "skills":
      return {
        kind: section.kind,
        title,
        items: section.groups.map(({ profileItemId, items }) => ({
          profileItemId,
          bullets: [],
          skillNames: items,
        })),
      };
    case "languages":
      return {
        kind: section.kind,
        title,
        items: section.items.map(({ profileItemId }) => ({
          profileItemId,
          bullets: [],
          skillNames: [],
        })),
      };
    default:
      return {
        kind: section.kind,
        title,
        items: section.items.map(({ profileItemId, bullets }) => ({
          profileItemId,
          bullets,
          skillNames: [],
        })),
      };
  }
}

type DraftBase = Pick<CvDraft, "id" | "name" | "preferences" | "approach">;

// what was sent along with the profile
interface WentBy {
  recommendations: readonly string[];
  guidelineIds: readonly string[];
}

function fromGenerateWire(
  wire: GenerateWire,
  base: DraftBase,
  { recommendations, guidelineIds }: WentBy,
  now = new Date().toISOString(),
): CvDraft {
  const draft: CvDraft = {
    id: base.id,
    name: base.name,
    preferences: base.preferences,
    writtenBy: {
      at: now,
      recommendations: [...recommendations],
      guidelineIds: [...guidelineIds],
      requests: wire.requestsToApplicants.map(toQuestion),
      preferences: base.preferences,
    },
    createdAt: now,
    updatedAt: now,
    sections: wire.sections.map(fromSectionWire),
  };
  if (base.approach !== undefined) draft.approach = base.approach;
  const headline = presentText(wire.headline);
  if (headline !== null) draft.headline = headline;
  const summary = presentText(wire.summary);
  if (summary !== null) draft.summary = summary;
  return cvDraftSchema.parse(draft);
}

export {
  fromAnalyzeResourceWire,
  fromGenerateWire,
  fromProposeApproachWire,
  fromSectionWire,
  presentText,
  toSectionWire,
};
export type { DraftBase, WentBy };
