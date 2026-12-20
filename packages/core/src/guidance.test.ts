import { describe, expect, it } from "vitest";
import {
  describeOrigin,
  groupGuidance,
  recommendationsLost,
  removeGuidance,
  removeGuideline,
  removeSource,
  sourcesLinkedFrom,
  type GuidanceSource,
} from "./guidance.ts";
import type { Workspace } from "./schemas/workspace.ts";
import { fixtureGuidance, fixtureWorkspace } from "./testing/fixtures.ts";
import { itemAt, sampleWorkspace } from "./testing/samples.ts";
import { readWorkspace } from "./workspace.ts";

const NOW = new Date("2026-12-20T12:00:00.000Z");
const LESSON = "res_dp000001";
const ARTICLE = "res_dp000005";

function recommendationIds({ drafts }: Workspace): string[] {
  return (itemAt(drafts).approach?.recommendations ?? []).map(({ id }) => id);
}

const idsOf = (entries: { id: string }[]) => entries.map(({ id }) => id);

const guidelineIdsOf = (...sources: string[]) =>
  idsOf(
    fixtureGuidance().guidelines.filter(
      ({ resourceId }) =>
        resourceId !== undefined && sources.includes(resourceId),
    ),
  );

const guidelineIdsWithout = (...sources: string[]) => {
  const gone = guidelineIdsOf(...sources);
  return idsOf(fixtureGuidance().guidelines).filter((id) => !gone.includes(id));
};

function outline({ resource, linked }: GuidanceSource): unknown {
  return linked.length === 0
    ? resource.title
    : [resource.title, linked.map(outline)];
}

describe("groupGuidance", () => {
  it("puts an article under the lesson that links it", () => {
    expect(groupGuidance(fixtureGuidance()).sources.map(outline)).toEqual([
      ["Project: Building Your Resume", ["Getting Your Résumé Read"]],
      "Careers office CV checklist",
      "My own rule",
    ]);
  });

  it("puts each guideline under its source, and the rest apart", () => {
    const { sources, withoutSource } = groupGuidance(fixtureGuidance());

    expect(idsOf(itemAt(sources, 0).guidelines)).toEqual(
      guidelineIdsOf(LESSON),
    );
    expect(idsOf(itemAt(itemAt(sources, 0).linked, 0).guidelines)).toEqual(
      guidelineIdsOf(ARTICLE),
    );
    expect(withoutSource.map(({ text }) => text)).toEqual([
      "Leave out hobbies unless they relate to the job",
    ]);
  });

  it("keeps an article and guidelines whose source is gone", () => {
    const guidance = fixtureGuidance();
    const [, ...resources] = guidance.resources;

    const { sources, withoutSource } = groupGuidance({
      ...guidance,
      resources,
    });

    expect(outline(itemAt(sources, 0))).toBe("Getting Your Résumé Read");
    expect(idsOf(withoutSource)).toEqual([
      ...guidelineIdsOf(LESSON),
      "gl_fx000016",
    ]);
  });

  it("shows sources that point at each other once", () => {
    const guidance = fixtureGuidance();
    itemAt(guidance.resources, 0).linkedFrom = itemAt(guidance.resources, 1).id;

    expect(groupGuidance(guidance).sources.map(outline)).toEqual([
      "Careers office CV checklist",
      "My own rule",
      ["Project: Building Your Resume", ["Getting Your Résumé Read"]],
    ]);
  });
});

describe("describeOrigin", () => {
  const { resources, guidelines } = fixtureGuidance();
  const originOf = (text: string) => {
    const guideline = guidelines.find((entry) => entry.text.startsWith(text));
    if (!guideline) throw new Error(`No guideline "${text}"`);
    return describeOrigin(guideline, resources);
  };

  it("names the source, and the lesson that links it", () => {
    expect(originOf("Keep the CV to one page")).toBe(
      "The Odin Project, Project: Building Your Resume",
    );
    expect(originOf("Write like a person")).toBe(
      "Joel Spolsky, Getting Your Résumé Read - linked from The Odin Project, Project: Building Your Resume",
    );
  });

  it("names the user's own", () => {
    expect(originOf("Start each bullet")).toBe("Careers office CV checklist");
    expect(originOf("Leave out hobbies")).toBe("Your own guideline");
  });
});

describe("removeGuideline", () => {
  it("removes it from the list and from saved plans", () => {
    const before = fixtureWorkspace("self-taught-developer");
    const result = removeGuideline(before, "gl_dp000102", NOW);

    expect(readWorkspace(result).issues).toEqual([]);
    expect(JSON.stringify(result)).not.toContain("gl_dp000102");
    expect(recommendationIds(result)).toContain("rec_je000001");
    expect(recommendationsLost(before, result)).toBe(0);
    expect(itemAt(result.drafts).updatedAt).toBe(NOW.toISOString());
  });

  it("drops a recommendation that rested on it alone", () => {
    const before = fixtureWorkspace("self-taught-developer");
    expect(recommendationIds(before)).toContain("rec_je000002");

    const result = removeGuideline(before, "gl_dp000501", NOW);

    expect(readWorkspace(result).issues).toEqual([]);
    expect(recommendationIds(result)).not.toContain("rec_je000002");
    expect(recommendationsLost(before, result)).toBe(1);
  });

  it("drops a conflict that involved it", () => {
    const workspace = sampleWorkspace();
    const conflict = (guidelineIds: string[]) => ({
      guidelineIds,
      description: "They disagree",
      suggestion: "Pick one",
    });
    const { approach } = itemAt(workspace.drafts);
    if (!approach) throw new Error("The sample has no approach");
    approach.conflicts = [
      conflict(["gl_a1b2c3d4", "gl_e5f6g7h8"]),
      conflict(["gl_e5f6g7h8", "gl_i9j0k1l2"]),
    ];

    const result = removeGuideline(workspace, "gl_a1b2c3d4", NOW);

    expect(itemAt(result.drafts).approach?.conflicts).toEqual([
      conflict(["gl_e5f6g7h8", "gl_i9j0k1l2"]),
    ]);
  });

  it("leaves a CV alone that doesn't use it", () => {
    const workspace = fixtureWorkspace("self-taught-developer");

    const result = removeGuideline(workspace, "gl_fx000014", NOW);

    expect(result.drafts[0]).toBe(workspace.drafts[0]);
  });
});

describe("removeSource", () => {
  it("takes its guidelines, and keeps a linked article as its own source", () => {
    const result = removeSource(
      fixtureWorkspace("self-taught-developer"),
      LESSON,
      { withLinked: false, now: NOW },
    );

    expect(readWorkspace(result).issues).toEqual([]);
    expect(JSON.stringify(result)).not.toContain(LESSON);
    expect(idsOf(result.guidelines)).toEqual(guidelineIdsWithout(LESSON));
    expect(groupGuidance(result).sources.map(outline)).toEqual([
      "Getting Your Résumé Read",
      "Careers office CV checklist",
      "My own rule",
    ]);
  });

  it("takes the articles it links along when asked", () => {
    const result = removeSource(
      fixtureWorkspace("self-taught-developer"),
      LESSON,
      { withLinked: true, now: NOW },
    );

    expect(readWorkspace(result).issues).toEqual([]);
    expect(JSON.stringify(result)).not.toContain(ARTICLE);
    expect(idsOf(result.guidelines)).toEqual(
      guidelineIdsWithout(LESSON, ARTICLE),
    );
  });

  it("leaves the lesson when only its article goes", () => {
    const result = removeSource(
      fixtureWorkspace("self-taught-developer"),
      ARTICLE,
      { withLinked: true, now: NOW },
    );

    expect(result.resources.map(({ id }) => id)).toContain(LESSON);
    expect(idsOf(result.guidelines)).toEqual(guidelineIdsWithout(ARTICLE));
  });
});

describe("removeGuidance", () => {
  const before = () => fixtureWorkspace("self-taught-developer");

  it("removes sources with what they link, and leaves the rest", () => {
    const workspace = before();
    const { sources } = groupGuidance(workspace);

    const result = removeGuidance(
      workspace,
      {
        sources: sources.filter(({ resource }) => resource.id === LESSON),
        withoutSource: [],
      },
      NOW,
    );

    expect(readWorkspace(result).issues).toEqual([]);
    expect(idsOf(result.resources)).toEqual(
      idsOf(workspace.resources).filter(
        (id) => id !== LESSON && id !== ARTICLE,
      ),
    );
    expect(idsOf(result.guidelines)).toEqual(
      guidelineIdsWithout(LESSON, ARTICLE),
    );
  });

  it("removes guidelines that have no source", () => {
    const workspace = before();
    const { withoutSource } = groupGuidance(workspace);
    expect(withoutSource).not.toEqual([]);

    const result = removeGuidance(
      workspace,
      { sources: [], withoutSource },
      NOW,
    );

    expect(result.resources).toEqual(workspace.resources);
    expect(groupGuidance(result).withoutSource).toEqual([]);
    expect(result.guidelines).toHaveLength(
      workspace.guidelines.length - withoutSource.length,
    );
  });

  it("takes along what rested on it when all of it goes", () => {
    const workspace = before();

    const result = removeGuidance(workspace, groupGuidance(workspace), NOW);

    expect(result.resources).toEqual([]);
    expect(result.guidelines).toEqual([]);
    expect(recommendationsLost(workspace, result)).toBeGreaterThan(0);
    expect(readWorkspace(result).issues).toEqual([]);
  });
});

describe("sourcesLinkedFrom", () => {
  it("follows links all the way down, once each", () => {
    const { resources } = fixtureGuidance();
    itemAt(resources, 2).linkedFrom = ARTICLE;
    itemAt(resources, 0).linkedFrom = "res_fx000003";

    expect(sourcesLinkedFrom(resources, LESSON).map(({ id }) => id)).toEqual([
      ARTICLE,
      "res_fx000003",
    ]);
  });
});
