import { describe, expect, it } from "vitest";
import { defaultPack } from "./default-pack.ts";
import odinProject from "./odin-project.json" with { type: "json" };

const { resources, guidelines } = defaultPack();
const resourceIds = new Set(resources.map(({ id }) => id));

describe("the default pack", () => {
  it("has a source for every guideline and a guideline from every source", () => {
    expect(new Set(guidelines.map(({ resourceId }) => resourceId))).toEqual(
      resourceIds,
    );
  });

  it("points a linked article at a lesson of The Odin Project", () => {
    const lessons = new Set(odinProject.sources.map(({ id }) => id));
    const linkedFrom = resources.flatMap((resource) =>
      resource.linkedFrom === undefined ? [] : [resource.linkedFrom],
    );
    expect(linkedFrom.length).toBeGreaterThan(0);
    expect(linkedFrom.filter((id) => !lessons.has(id))).toEqual([]);
  });

  it("keeps everything from The Odin Project in the file under its license", () => {
    const fromLessons = resources.filter(
      (resource) =>
        resource.kind === "url" &&
        new URL(resource.url).hostname === "www.theodinproject.com",
    );
    expect(fromLessons.map(({ id }) => id)).toEqual(
      odinProject.sources.map(({ id }) => id),
    );
  });

  it("says what each source is about, and quotes no more than a sentence or so", () => {
    expect(resources.filter(({ summary }) => summary === undefined)).toEqual(
      [],
    );
    const long = guidelines.filter(
      ({ quote = "" }) => quote.split(/\s+/).length > 25,
    );
    expect(long).toEqual([]);
  });

  it("quotes the words behind every guideline", () => {
    expect(guidelines.filter(({ quote }) => quote === undefined)).toEqual([]);
  });

  it("starts with every guideline on, unless it comes with a caveat", () => {
    expect(
      guidelines.filter(
        ({ caveat, enabled }) => enabled !== (caveat === undefined),
      ),
    ).toEqual([]);
  });
});
