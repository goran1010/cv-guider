import { describe, expect, test } from "vitest";
import { analyzeResource } from "../../../src/core/ai/tasks/analyzeResource.ts";
import type { Guideline } from "../../../src/core/schemas/guideline.ts";
import type { Workspace } from "../../../src/core/schemas/workspace.ts";
import {
  applyAnalysis,
  changeGuideline,
  changeSource,
  costOfReplacing,
  isWordForWord,
  newFile,
  newLink,
  newNote,
  takeWordForWord,
} from "../../../src/core/sources.ts";
import { fixtureWorkspace } from "../../../src/core/testing/fixtures.ts";
import { mockLlmClient } from "../../../src/core/testing/mockLlmClient.ts";
import {
  itemAt,
  sampleAnalyzeResourceWire,
} from "../../../src/core/testing/samples.ts";
import { readWorkspace } from "../../../src/core/workspace.ts";

const NOW = new Date("2026-12-20T12:00:00.000Z");
const TEXT = "Be human: come across as a human being. One page is enough.";

const read = (workspace: Workspace) => {
  expect(readWorkspace(workspace)).toMatchObject({
    readable: true,
    issues: [],
  });
  return workspace;
};

function withNote(content = TEXT) {
  const note = newNote({ title: "From my mentor", content }, NOW);
  const workspace = fixtureWorkspace("career-changer");
  return {
    id: note.id,
    workspace: read({
      ...workspace,
      resources: [...workspace.resources, note],
    }),
  };
}

const guidelinesOf = ({ guidelines }: Workspace, id: string) =>
  guidelines.filter(({ resourceId }) => resourceId === id);

const sourceOf = ({ resources }: Workspace, id: string) =>
  itemAt(resources.filter((resource) => resource.id === id));

async function analyzed(workspace: Workspace, id: string) {
  const result = await analyzeResource(
    mockLlmClient({ analyzeResource: sampleAnalyzeResourceWire }),
    { resource: sourceOf(workspace, id), text: TEXT },
    { now: NOW.toISOString() },
  );
  return { result, workspace: read(applyAnalysis(workspace, result, NOW)) };
}

const reworded = (workspace: Workspace, { id }: Guideline, text: string) => ({
  ...workspace,
  guidelines: workspace.guidelines.map((guideline) =>
    guideline.id === id ? changeGuideline(guideline, { text }) : guideline,
  ),
});

describe("applyAnalysis", () => {
  test("puts what the AI took next to the source", async () => {
    const { id, workspace } = withNote();

    const { result, workspace: after } = await analyzed(workspace, id);

    expect(sourceOf(after, id)).toStrictEqual(result.resource);
    expect(guidelinesOf(after, id)).toEqual(result.guidelines);
    expect(after.guidelines).toHaveLength(workspace.guidelines.length + 2);
  });

  test("replaces what an earlier reading took", async () => {
    const { id, workspace } = withNote();
    const first = (await analyzed(workspace, id)).workspace;

    const second = (await analyzed(first, id)).workspace;

    expect(guidelinesOf(second, id)).toHaveLength(2);
    const earlier = guidelinesOf(first, id).map((guideline) => guideline.id);
    expect(
      second.guidelines.filter((guideline) => earlier.includes(guideline.id)),
    ).toEqual([]);
  });

  test("clears the error of a reading that failed", async () => {
    const { id, workspace } = withNote();
    Object.assign(sourceOf(workspace, id), { status: "failed", error: "Busy" });

    const after = (await analyzed(read(workspace), id)).workspace;

    expect(sourceOf(after, id)).toMatchObject({ status: "analyzed" });
    expect(sourceOf(after, id)).not.toHaveProperty("error");
  });

  test("keeps a title changed while the AI was reading", async () => {
    const { id, workspace } = withNote();
    const { result } = await analyzed(workspace, id);
    const renamed = changeSource(workspace, id, {
      title: "Ana",
      content: TEXT,
    });

    expect(sourceOf(applyAnalysis(renamed, result, NOW), id).title).toBe("Ana");
  });

  test("changes nothing when the source is gone", async () => {
    const { id, workspace } = withNote();
    const { result } = await analyzed(workspace, id);

    expect(
      applyAnalysis(fixtureWorkspace("career-changer"), result, NOW),
    ).toEqual(fixtureWorkspace("career-changer"));
  });
});

describe("takeWordForWord", () => {
  test("makes the note one guideline of the person's own", () => {
    const { id, workspace } = withNote();

    const after = read(takeWordForWord(workspace, id, NOW));

    expect(guidelinesOf(after, id)).toMatchObject([
      { origin: "user", text: TEXT, enabled: true },
    ]);
    expect(isWordForWord({ guidelines: guidelinesOf(after, id) })).toBe(true);
  });

  test("takes the place of what the AI took, and the other way around", async () => {
    const { id, workspace } = withNote();
    const byAi = (await analyzed(workspace, id)).workspace;
    expect(isWordForWord({ guidelines: guidelinesOf(byAi, id) })).toBe(false);

    const asItIs = read(takeWordForWord(byAi, id, NOW));
    expect(sourceOf(asItIs, id)).toStrictEqual(sourceOf(workspace, id));
    expect(guidelinesOf(asItIs, id)).toHaveLength(1);

    const again = (await analyzed(asItIs, id)).workspace;
    expect(isWordForWord({ guidelines: guidelinesOf(again, id) })).toBe(false);
  });
});

describe("changeSource", () => {
  const change = { title: "Ana's advice", content: "Two pages are fine." };

  test("keeps a note used word for word the same as its guideline", () => {
    const { id, workspace } = withNote();

    const after = read(
      changeSource(takeWordForWord(workspace, id, NOW), id, change),
    );

    expect(sourceOf(after, id)).toMatchObject(change);
    expect(itemAt(guidelinesOf(after, id)).text).toBe(change.content);
  });

  test("has a changed text read again, and keeps what was taken until then", async () => {
    const { id, workspace } = withNote();
    const before = (await analyzed(workspace, id)).workspace;

    const after = read(changeSource(before, id, change));

    expect(sourceOf(after, id).status).toBe("pending");
    expect(guidelinesOf(after, id)).toEqual(guidelinesOf(before, id));
  });

  test("changes the text taken from a file too", () => {
    const { workspace } = withNote();
    const file = newFile({ title: "Guide", content: TEXT }, "guide.pdf", NOW);
    const before = read({ ...workspace, resources: [file] });

    expect(
      itemAt(read(changeSource(before, file.id, change)).resources),
    ).toEqual({
      ...file,
      ...change,
    });
  });

  test("changes who wrote an article and when, and never its address", () => {
    const { workspace } = withNote();
    const link = newLink(
      { title: "Guide", content: TEXT },
      { url: "https://blog.example/guide", author: "Robin", published: "2024" },
      NOW,
    );
    const before = read({ ...workspace, resources: [link] });

    const after = read(
      changeSource(before, link.id, change, { published: "2025-03" }),
    );

    const { author: _, ...rest } = link;
    expect(after.resources).toEqual([
      { ...rest, ...change, published: "2025-03" },
    ]);
  });

  test("leaves a default source as it is", () => {
    const { workspace } = withNote();
    const { id } = itemAt(
      workspace.resources.filter(({ origin }) => origin === "default-pack"),
    );

    expect(changeSource(workspace, id, change).resources).toEqual(
      workspace.resources,
    );
  });

  test("leaves the reading alone when only the title changes", async () => {
    const { id, workspace } = withNote();
    const before = (await analyzed(workspace, id)).workspace;

    const after = changeSource(before, id, { ...change, content: TEXT });

    expect(sourceOf(after, id)).toMatchObject({
      title: change.title,
      status: "analyzed",
    });
  });
});

describe("changeGuideline", () => {
  const { guidelines } = fixtureWorkspace("career-changer");
  const extracted = itemAt(
    guidelines.filter(({ origin }) => origin === "extracted"),
  );

  test("marks one from a source that was reworded or switched", () => {
    expect(changeGuideline(extracted, { text: "Other words" })).toEqual({
      ...extracted,
      text: "Other words",
      changed: true,
    });
    expect(changeGuideline(extracted, { enabled: false }).changed).toBe(true);
  });

  test("doesn't mark one saved as it was, nor the person's own", () => {
    const own = itemAt(guidelines.filter(({ origin }) => origin === "user"));

    expect(changeGuideline(extracted, { text: extracted.text })).toEqual(
      extracted,
    );
    expect(changeGuideline(own, { text: "Other words" })).not.toHaveProperty(
      "changed",
    );
  });
});

describe("costOfReplacing", () => {
  test("is nothing for a source that gave nothing yet", () => {
    const { id, workspace } = withNote();

    expect(costOfReplacing(workspace, id)).toEqual({
      changed: 0,
      recommendations: 0,
    });
  });

  test("counts changed guidelines and the recommendations that rest on them", async () => {
    const { id, workspace } = withNote();
    const after = (await analyzed(workspace, id)).workspace;
    const taken = guidelinesOf(after, id);
    const approach = itemAt(after.drafts).approach;
    const [recommendation] = approach?.recommendations ?? [];
    if (recommendation === undefined) throw new Error("No recommendation");
    recommendation.basis = {
      guidelineIds: taken.map((guideline) => guideline.id),
      preferences: false,
      general: false,
    };

    expect(
      costOfReplacing(reworded(after, itemAt(taken), "Other words"), id),
    ).toEqual({ changed: 1, recommendations: 1 });
  });
});
