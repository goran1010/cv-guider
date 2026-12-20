import type { AnalyzeResourceResult } from "./ai/tasks/analyze-resource.ts";
import { recommendationsLost, withoutGuidelines } from "./guidance.ts";
import { newId } from "./id.ts";
import type { Guideline } from "./schemas/guideline.ts";
import type { Resource } from "./schemas/resource.ts";
import type { Workspace } from "./schemas/workspace.ts";

// In characters, about 500 tokens: a note used word for word goes to the AI whole with
// every request.
export const WORD_FOR_WORD_LIMIT = 2_000;

export interface SourceText {
  title: string;
  content: string;
}

export interface ArticleDetails {
  author?: string | undefined;
  // a year, a month or a day
  published?: string | undefined;
}

const newSource = ({ title, content }: SourceText, now: Date) => ({
  id: newId("res"),
  origin: "user" as const,
  title,
  content,
  status: "pending" as const,
  addedAt: now.toISOString(),
});

export function newNote(text: SourceText, now = new Date()): Resource {
  return { ...newSource(text, now), kind: "note" };
}

// only the text of a file is kept, not the file itself
export function newFile(
  text: SourceText,
  fileName: string,
  now = new Date(),
): Resource {
  return { ...newSource(text, now), kind: "file", fileName };
}

export function newLink(
  text: SourceText,
  { url, ...details }: ArticleDetails & { url: string },
  now = new Date(),
): Resource {
  return { ...newSource(text, now), ...details, kind: "url", url };
}

const takenFrom = (workspace: Workspace, resourceId: string) =>
  workspace.guidelines.filter(
    (guideline) => guideline.resourceId === resourceId,
  );

// Puts a source and what it gives in place of the source as it was, and takes what it
// gave before out of everything that uses it.
function replaceSource(
  workspace: Workspace,
  resource: Resource,
  guidelines: readonly Guideline[],
  now: Date,
): Workspace {
  const earlier = takenFrom(workspace, resource.id).map(({ id }) => id);
  const cleared = withoutGuidelines(workspace, new Set(earlier), now);
  return {
    ...cleared,
    resources: cleared.resources.map((entry) =>
      entry.id === resource.id ? resource : entry,
    ),
    guidelines: [...cleared.guidelines, ...guidelines],
  };
}

function find(workspace: Workspace, resourceId: string): Resource | undefined {
  return workspace.resources.find(({ id }) => id === resourceId);
}

// The source may have been renamed while the AI read it, or deleted: then there's
// nothing to put the result on.
export function applyAnalysis(
  workspace: Workspace,
  {
    resource: { id, summary, ignored, analyzedAt },
    guidelines,
  }: Pick<AnalyzeResourceResult, "resource" | "guidelines">,
  now = new Date(),
): Workspace {
  const current = find(workspace, id);
  if (current === undefined) return workspace;
  const { error: _, ...source } = current;
  return replaceSource(
    workspace,
    {
      ...source,
      status: "analyzed",
      ...(summary === undefined ? {} : { summary }),
      ...(ignored === undefined ? {} : { ignored }),
      ...(analyzedAt === undefined ? {} : { analyzedAt }),
    },
    guidelines,
    now,
  );
}

// Makes a note one guideline in the person's own words.
export function takeWordForWord(
  workspace: Workspace,
  resourceId: string,
  now = new Date(),
): Workspace {
  const current = find(workspace, resourceId);
  if (current?.kind !== "note") return workspace;
  const { id, kind, origin, title, content, addedAt } = current;
  return replaceSource(
    workspace,
    { id, kind, origin, title, content, status: "pending", addedAt },
    [
      {
        id: newId("gl"),
        text: content,
        category: "other",
        origin: "user",
        resourceId,
        enabled: true,
      },
    ],
    now,
  );
}

export function isWordForWord({
  guidelines,
}: {
  guidelines: readonly Guideline[];
}): boolean {
  return guidelines.some(
    ({ origin, resourceId }) => origin === "user" && resourceId !== undefined,
  );
}

// A note used word for word stays the same as its guideline. A source that the AI has
// read waits to be read again when its text changes, and keeps what was taken until then.
export function changeSource(
  workspace: Workspace,
  resourceId: string,
  { title, content }: SourceText,
  details?: ArticleDetails,
): Workspace {
  const change = (resource: Resource): Resource => {
    const { author: _author, published: _published, ...rest } = resource;
    return {
      ...(details === undefined ? resource : { ...rest, ...details }),
      title,
      content,
      status: content === resource.content ? resource.status : "pending",
    };
  };
  return {
    ...workspace,
    resources: workspace.resources.map((resource) =>
      resource.id === resourceId && resource.origin === "user"
        ? change(resource)
        : resource,
    ),
    guidelines: workspace.guidelines.map((guideline) =>
      guideline.origin === "user" && guideline.resourceId === resourceId
        ? { ...guideline, text: content }
        : guideline,
    ),
  };
}

// Remembers what the person did to a guideline the AI took, since reading the source
// again would undo it.
export function changeGuideline(
  guideline: Guideline,
  change: Partial<Pick<Guideline, "text" | "category" | "enabled">>,
): Guideline {
  const changed = { ...guideline, ...change };
  const isSame =
    changed.text === guideline.text &&
    changed.category === guideline.category &&
    changed.enabled === guideline.enabled;
  return guideline.origin !== "extracted" || isSame
    ? changed
    : { ...changed, changed: true };
}

export interface ReplacingCost {
  // guidelines the person changed
  changed: number;
  // recommendations in saved approaches that rest only on what the source gave
  recommendations: number;
}

// what goes when a source's guidelines are taken again
export function costOfReplacing(
  workspace: Workspace,
  resourceId: string,
): ReplacingCost {
  const taken = takenFrom(workspace, resourceId);
  const ids = new Set(taken.map(({ id }) => id));
  return {
    changed: taken.filter((guideline) => guideline.changed).length,
    recommendations: recommendationsLost(
      workspace,
      withoutGuidelines(workspace, ids, new Date()),
    ),
  };
}
