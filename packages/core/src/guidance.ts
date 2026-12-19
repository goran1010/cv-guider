import type { Guideline } from "./schemas/guideline.ts";
import type { Resource } from "./schemas/resource.ts";
import type { Workspace } from "./schemas/workspace.ts";

export interface GuidanceSource {
  resource: Resource;
  guidelines: Guideline[];
  // sources found through this one, e.g. the articles a lesson links
  linked: GuidanceSource[];
}

export interface GroupedGuidance {
  sources: GuidanceSource[];
  withoutSource: Guideline[];
}

// Every source and guideline lands somewhere exactly once, even when the source it
// points at is gone or two sources point at each other.
export function groupGuidance({
  resources,
  guidelines,
}: Pick<Workspace, "resources" | "guidelines">): GroupedGuidance {
  const ids = new Set(resources.map(({ id }) => id));
  const placed = new Set<string>();

  const toSource = (resource: Resource): GuidanceSource => {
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
  };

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
