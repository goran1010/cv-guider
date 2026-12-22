import type { CvApproach } from "./schemas/approach.ts";
import type { CvDraft } from "./schemas/draft.ts";
import type { Guideline } from "./schemas/guideline.ts";
import type { Resource } from "./schemas/resource.ts";
import type { Workspace } from "./schemas/workspace.ts";

interface GuidanceSource {
  resource: Resource;
  guidelines: Guideline[];
  // sources found through this one, e.g. the articles a lesson links
  linked: GuidanceSource[];
}

interface GroupedGuidance {
  sources: GuidanceSource[];
  withoutSource: Guideline[];
}

// Every source and guideline lands somewhere exactly once, even when the source it
// points at is gone or two sources point at each other.
function groupGuidance({
  resources,
  guidelines,
}: Pick<Workspace, "resources" | "guidelines">): GroupedGuidance {
  const ids = new Set(resources.map(({ id }) => id));
  const placed = new Set<string>();

  function toSource(resource: Resource): GuidanceSource {
    placed.add(resource.id);
    return {
      resource,
      guidelines: guidelines.filter(
        ({ resourceId }) => resourceId === resource.id,
      ),
      linked: resources
        .filter(
          ({ id, linkedFrom }) => linkedFrom === resource.id && !placed.has(id),
        )
        .map(toSource),
    };
  }

  const sources = resources
    .filter(
      ({ linkedFrom }) => linkedFrom === undefined || !ids.has(linkedFrom),
    )
    .map(toSource);
  for (const resource of resources) {
    if (!placed.has(resource.id)) sources.push(toSource(resource));
  }

  return {
    sources,
    withoutSource: guidelines.filter(
      ({ resourceId }) => resourceId === undefined || !ids.has(resourceId),
    ),
  };
}

function nameOf({ author, title }: Resource): string {
  return author === undefined ? title : `${author}, ${title}`;
}

// where a guideline comes from, down to the lesson that links an article
function describeOrigin(
  { resourceId }: Guideline,
  resources: readonly Resource[],
): string {
  const source = resources.find(({ id }) => id === resourceId);
  if (source === undefined) return "Your own guideline";
  const parent = resources.find(({ id }) => id === source.linkedFrom);
  return parent === undefined
    ? nameOf(source)
    : `${nameOf(source)} - linked from ${nameOf(parent)}`;
}

// Every source found through this one, however far down.
function sourcesLinkedFrom(
  resources: readonly Resource[],
  resourceId: string,
): Resource[] {
  const found = new Map<string, Resource>();
  function visit(parentId: string) {
    for (const resource of resources) {
      if (
        resource.linkedFrom === parentId &&
        resource.id !== resourceId &&
        !found.has(resource.id)
      ) {
        found.set(resource.id, resource);
        visit(resource.id);
      }
    }
  }
  visit(resourceId);
  return [...found.values()];
}

// A recommendation that rested only on removed guidelines goes with them, and so does
// a conflict that involved one: with a side gone, there's nothing left to settle.
function approachWithout(
  approach: CvApproach,
  removed: ReadonlySet<string>,
): CvApproach {
  const recommendations: CvApproach["recommendations"] = [];
  for (const recommendation of approach.recommendations) {
    const { basis } = recommendation;
    const guidelineIds = basis.guidelineIds.filter((id) => !removed.has(id));
    if (guidelineIds.length > 0 || basis.preferences || basis.general) {
      recommendations.push({
        ...recommendation,
        basis: { ...basis, guidelineIds },
      });
    }
  }
  return {
    ...approach,
    recommendations,
    conflicts: approach.conflicts.filter(
      ({ guidelineIds }) => !guidelineIds.some((id) => removed.has(id)),
    ),
  };
}

function uses(approach: CvApproach, removed: ReadonlySet<string>): boolean {
  return [
    ...approach.recommendations.map(({ basis }) => basis),
    ...approach.conflicts,
  ].some(({ guidelineIds }) => guidelineIds.some((id) => removed.has(id)));
}

function withoutGuidelines(
  workspace: Workspace,
  removed: ReadonlySet<string>,
  now: Date,
): Workspace {
  return {
    ...workspace,
    guidelines: workspace.guidelines.filter(({ id }) => !removed.has(id)),
    drafts: workspace.drafts.map((draft): CvDraft => {
      const { approach } = draft;
      if (approach === undefined || !uses(approach, removed)) return draft;
      return {
        ...draft,
        approach: approachWithout(approach, removed),
        updatedAt: now.toISOString(),
      };
    }),
  };
}

function recommendationCount({ drafts }: Workspace): number {
  let count = 0;
  for (const { approach } of drafts) {
    if (approach !== undefined) count += approach.recommendations.length;
  }
  return count;
}

// how many recommendations in saved approaches a removal takes along
function recommendationsLost(before: Workspace, after: Workspace): number {
  return recommendationCount(before) - recommendationCount(after);
}

function removeGuideline(
  workspace: Workspace,
  guidelineId: string,
  now = new Date(),
): Workspace {
  return withoutGuidelines(workspace, new Set([guidelineId]), now);
}

function withoutSources(
  workspace: Workspace,
  gone: ReadonlySet<string>,
  now: Date,
): Workspace {
  const guidelineIds = workspace.guidelines
    .filter(
      ({ resourceId }) => resourceId !== undefined && gone.has(resourceId),
    )
    .map(({ id }) => id);

  const resources: Resource[] = [];
  for (const resource of workspace.resources) {
    if (gone.has(resource.id)) continue;
    if (resource.linkedFrom !== undefined && gone.has(resource.linkedFrom)) {
      const { linkedFrom, ...unlinked } = resource;
      resources.push(unlinked);
    } else {
      resources.push(resource);
    }
  }

  return {
    ...withoutGuidelines(workspace, new Set(guidelineIds), now),
    resources,
  };
}

// Removes a source with its guidelines. The sources it links either go too or stay
// as sources of their own.
function removeSource(
  workspace: Workspace,
  resourceId: string,
  {
    withLinked,
    now = new Date(),
  }: { withLinked: boolean; now?: Date | undefined },
): Workspace {
  const gone = new Set([resourceId]);
  if (withLinked) {
    for (const { id } of sourcesLinkedFrom(workspace.resources, resourceId)) {
      gone.add(id);
    }
  }
  return withoutSources(workspace, gone, now);
}

function sourceIds(sources: readonly GuidanceSource[]): string[] {
  const ids: string[] = [];
  for (const { resource, linked } of sources) {
    ids.push(resource.id, ...sourceIds(linked));
  }
  return ids;
}

// removes everything in a group: its sources down to the last one they link, and its
// guidelines that have no source
function removeGuidance(
  workspace: Workspace,
  { sources, withoutSource }: GroupedGuidance,
  now = new Date(),
): Workspace {
  return withoutGuidelines(
    withoutSources(workspace, new Set(sourceIds(sources)), now),
    new Set(withoutSource.map(({ id }) => id)),
    now,
  );
}

export {
  describeOrigin,
  groupGuidance,
  recommendationsLost,
  removeGuidance,
  removeGuideline,
  removeSource,
  sourcesLinkedFrom,
  withoutGuidelines,
};
export type { GroupedGuidance, GuidanceSource };
