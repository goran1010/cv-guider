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

export function presentText(value: string | null): string | null {
  return value === null || value.trim() === "" ? null : value;
}

export function optionalField<Key extends string, Value>(
  key: Key,
  value: Value | null | undefined,
): Partial<Record<Key, Value>> {
  return value === null || value === undefined
    ? {}
    : ({ [key]: value } as Record<Key, Value>);
}

export function fromAnalyzeResourceWire(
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
      const presentCaveat = presentText(caveat);
      return guidelineSchema.parse({
        id: newId("gl"),
        origin: "extracted",
        resourceId: resource.id,
        text,
        category,
        ...optionalField("quote", presentText(quote)),
        ...optionalField("caveat", presentCaveat),
        enabled: presentCaveat === null || !mayBeOutOfDate,
      } satisfies Guideline);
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

export function fromProposeApproachWire(
  wire: ProposeApproachWire,
  now = new Date().toISOString(),
): CvApproach {
  return cvApproachSchema.parse({
    recommendations: wire.recommendations.map(({ basis, text }) => ({
      id: newId("rec"),
      text,
      basis,
      decision: "pending",
    })),
    conflicts: wire.conflicts.map(
      ({ guidelines, description, suggestion }) => ({
        guidelineIds: guidelines.map(({ id }) => id),
        description,
        suggestion,
      }),
    ),
    missingInfo: [
      ...wire.requestsToApplicants.map((request) => ({
        question: toQuestion(request),
      })),
      ...wire.missingInfo.map(({ profileItemId, question }) => ({
        question,
        ...optionalField("profileItemId", profileItemId),
      })),
    ],
    createdAt: now,
  } satisfies CvApproach);
}

export function fromSectionWire({
  kind,
  title,
  items,
}: SectionWire): DraftSection {
  const titleField = optionalField("title", presentText(title));
  switch (kind) {
    case "skills":
      return {
        kind,
        ...titleField,
        groups: items.map(({ profileItemId, skillNames }) => ({
          profileItemId,
          items: skillNames,
        })),
      };
    case "languages":
      return {
        kind,
        ...titleField,
        items: items.map(({ profileItemId }) => ({ profileItemId })),
      };
    default:
      return {
        kind,
        ...titleField,
        items: items.map(({ profileItemId, bullets }) => ({
          profileItemId,
          bullets,
        })),
      };
  }
}

export function toSectionWire(section: DraftSection): SectionWire {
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

export type DraftBase = Pick<
  CvDraft,
  "id" | "name" | "preferences" | "approach"
>;

// what was sent along with the profile
export interface WentBy {
  recommendations: readonly string[];
  guidelineIds: readonly string[];
}

export function fromGenerateWire(
  wire: GenerateWire,
  base: DraftBase,
  { recommendations, guidelineIds }: WentBy,
  now = new Date().toISOString(),
): CvDraft {
  return cvDraftSchema.parse({
    id: base.id,
    name: base.name,
    preferences: base.preferences,
    ...optionalField("approach", base.approach),
    writtenBy: {
      at: now,
      recommendations: [...recommendations],
      guidelineIds: [...guidelineIds],
      requests: wire.requestsToApplicants.map(toQuestion),
      preferences: base.preferences,
    },
    createdAt: now,
    updatedAt: now,
    ...optionalField("headline", presentText(wire.headline)),
    ...optionalField("summary", presentText(wire.summary)),
    sections: wire.sections.map(fromSectionWire),
  } satisfies CvDraft);
}
