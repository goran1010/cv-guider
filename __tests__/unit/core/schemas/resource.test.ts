import { describe, expect, test } from "vitest";
import { issuePaths, withChange } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleResources,
} from "../../../../src/core/testing/samples.ts";
import {
  resourceSchema,
  type Resource,
} from "../../../../src/core/schemas/resource.ts";

function resourceIssues(
  index: number,
  change: (resource: Resource) => void = () => undefined,
) {
  return issuePaths(
    resourceSchema,
    withChange(itemAt(sampleResources(), index), change),
  );
}

describe("resourceSchema", () => {
  test.each([
    [0, "url"],
    [1, "note"],
    [2, "file"],
  ])("accepts sample %i, a %s resource", (index) => {
    expect(resourceIssues(index)).toEqual([]);
  });

  test("accepts a resource linked from another one", () => {
    expect(resourceIssues(0, (r) => (r.linkedFrom = "res_e5f6g7h8"))).toEqual(
      [],
    );
  });

  test.each(["2004", "2004-09", "2004-09-25"])(
    "accepts %s as a publication date",
    (published) => {
      expect(resourceIssues(0, (r) => (r.published = published))).toEqual([]);
    },
  );

  test.each<[string, number, (resource: Resource) => void, string]>([
    [
      "a url resource without a URL",
      0,
      (r) => {
        Reflect.deleteProperty(r, "url");
      },
      "url",
    ],
    [
      "a note without text",
      1,
      (r) => {
        Reflect.deleteProperty(r, "content");
      },
      "content",
    ],
    [
      "a file resource without a file name",
      2,
      (r) => {
        Reflect.deleteProperty(r, "fileName");
      },
      "fileName",
    ],
    [
      "stored text on a default-pack source",
      0,
      (r) => {
        r.content = "The whole article";
      },
      "content",
    ],
    [
      "a failed analysis without an error",
      2,
      (r) => {
        Reflect.deleteProperty(r, "error");
      },
      "error",
    ],
    [
      "an error on an analyzed resource",
      0,
      (r) => {
        r.error = "Something broke";
      },
      "error",
    ],
    [
      "a publication date that isn't a date",
      0,
      (r) => {
        r.published = "September 2004";
      },
      "published",
    ],
    [
      "a resource linked from itself",
      0,
      (r) => {
        r.linkedFrom = r.id;
      },
      "linkedFrom",
    ],
    [
      "a link from something that isn't a resource",
      0,
      (r) => {
        r.linkedFrom = "gl_a1b2c3d4";
      },
      "linkedFrom",
    ],
    [
      "a URL field on a note",
      1,
      (r) => {
        Object.assign(r, { url: "https://example.com" });
      },
      "",
    ],
  ])("rejects %s", (_case, index, change, path) => {
    expect(resourceIssues(index, change)).toEqual([path]);
  });

  test("rejects an unknown kind", () => {
    expect(
      resourceIssues(1, (r) => Object.assign(r, { kind: "video" })),
    ).not.toEqual([]);
  });
});
