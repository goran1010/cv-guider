import { withoutGuidelines } from "../guidance.ts";
import type { Guideline } from "../schemas/guideline.ts";
import type { Resource } from "../schemas/resource.ts";
import type { Workspace } from "../schemas/workspace.ts";
import { emptyWorkspace } from "../workspace.ts";
import { DEFAULT_PACK_VERSION, defaultPack } from "./defaultPack.ts";

function newWorkspace(now = new Date()): Workspace {
  return {
    ...emptyWorkspace(now),
    ...defaultPack(),
    defaultPackVersion: DEFAULT_PACK_VERSION,
  };
}

function isDefault({ origin }: Resource | Guideline): boolean {
  return origin === "default-pack";
}

function isOwn(entry: Resource | Guideline): boolean {
  return !isDefault(entry);
}

// for a workspace saved before there was a default pack, until the person answers
function shouldOfferDefaultPack({
  defaultPackVersion,
  resources,
  guidelines,
}: Workspace): boolean {
  return (
    defaultPackVersion === undefined &&
    !resources.some(isDefault) &&
    !guidelines.some(isDefault)
  );
}

function declineDefaultPack(workspace: Workspace): Workspace {
  return { ...workspace, defaultPackVersion: DEFAULT_PACK_VERSION };
}

// Puts the default sources and guidelines in as they come, whatever was done to them.
// The person's own stay, after the default ones.
function restoreDefaultPack(workspace: Workspace, now = new Date()): Workspace {
  const pack = defaultPack();
  const current = new Set(pack.guidelines.map(({ id }) => id));
  const dropped = workspace.guidelines
    .filter((guideline) => isDefault(guideline) && !current.has(guideline.id))
    .map(({ id }) => id);
  const kept = withoutGuidelines(workspace, new Set(dropped), now);
  return {
    ...kept,
    resources: [...pack.resources, ...kept.resources.filter(isOwn)],
    guidelines: [...pack.guidelines, ...kept.guidelines.filter(isOwn)],
    defaultPackVersion: DEFAULT_PACK_VERSION,
  };
}

interface DefaultPackChanges {
  // deleted ones that come back
  sources: number;
  guidelines: number;
  // guidelines that get their own wording back
  reworded: number;
  // guidelines that turn on or off again
  switched: number;
  // default guidelines from another version of the pack, which go
  dropped: number;
}

// what restoring the default pack would change
function defaultPackChanges(workspace: Workspace): DefaultPackChanges {
  const pack = defaultPack();
  const sourceIds = new Set(workspace.resources.map(({ id }) => id));
  const byId = new Map(workspace.guidelines.map((entry) => [entry.id, entry]));
  const pairs: { original: Guideline; present: Guideline }[] = [];
  for (const original of pack.guidelines) {
    const present = byId.get(original.id);
    if (present !== undefined) pairs.push({ original, present });
  }
  return {
    sources: pack.resources.filter(({ id }) => !sourceIds.has(id)).length,
    guidelines: pack.guidelines.length - pairs.length,
    reworded: pairs.filter(
      ({ original, present }) =>
        present.text !== original.text ||
        present.category !== original.category,
    ).length,
    switched: pairs.filter(
      ({ original, present }) => present.enabled !== original.enabled,
    ).length,
    dropped: workspace.guidelines.filter(isDefault).length - pairs.length,
  };
}

// whether the guidance holds anything that a new workspace wouldn't
function hasOwnGuidance(workspace: Workspace): boolean {
  const { resources, guidelines } = workspace;
  if (resources.length === 0 && guidelines.length === 0) return false;
  return (
    resources.some(isOwn) ||
    guidelines.some(isOwn) ||
    Object.values(defaultPackChanges(workspace)).some((count) => count > 0)
  );
}

export {
  declineDefaultPack,
  defaultPackChanges,
  hasOwnGuidance,
  newWorkspace,
  restoreDefaultPack,
  shouldOfferDefaultPack,
};
export type { DefaultPackChanges };
