import { describe, expect, it } from "vitest";
import { groupGuidance, type GuidanceSource } from "./guidance.ts";
import { fixtureGuidance } from "./testing/fixtures.ts";
import { itemAt } from "./testing/samples.ts";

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

    expect(itemAt(sources, 0).guidelines).toHaveLength(5);
    expect(itemAt(itemAt(sources, 0).linked, 0).guidelines).toHaveLength(5);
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
    expect(withoutSource).toHaveLength(6);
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
