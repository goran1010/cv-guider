import { describe, expect, test } from "vitest";
import { issuePaths } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleResources,
} from "../../../../src/core/testing/samples.ts";
import { resourceSchema } from "../../../../src/core/schemas/resource.ts";

describe("resourceSchema", () => {
  test.each([
    [0, "url"],
    [1, "note"],
    [2, "file"],
  ])("accepts sample %i, a %s resource", (index) => {
    expect(
      issuePaths(resourceSchema, itemAt(sampleResources(), index)),
    ).toEqual([]);
  });

  test("accepts a resource linked from another one", () => {
    const resource = itemAt(sampleResources(), 0);
    resource.linkedFrom = "res_e5f6g7h8";

    expect(issuePaths(resourceSchema, resource)).toEqual([]);
  });

  test.each(["2004", "2004-09", "2004-09-25"])(
    "accepts %s as a publication date",
    (published) => {
      const resource = itemAt(sampleResources(), 0);
      resource.published = published;

      expect(issuePaths(resourceSchema, resource)).toEqual([]);
    },
  );

  test("rejects a url resource without a URL", () => {
    const resource = itemAt(sampleResources(), 0);
    Reflect.deleteProperty(resource, "url");

    expect(issuePaths(resourceSchema, resource)).toEqual(["url"]);
  });

  test("rejects a note without text", () => {
    const resource = itemAt(sampleResources(), 1);
    Reflect.deleteProperty(resource, "content");

    expect(issuePaths(resourceSchema, resource)).toEqual(["content"]);
  });

  test("rejects a file resource without a file name", () => {
    const resource = itemAt(sampleResources(), 2);
    Reflect.deleteProperty(resource, "fileName");

    expect(issuePaths(resourceSchema, resource)).toEqual(["fileName"]);
  });

  test("rejects stored text on a default-pack source", () => {
    const resource = itemAt(sampleResources(), 0);
    resource.content = "The whole article";

    expect(issuePaths(resourceSchema, resource)).toEqual(["content"]);
  });

  test("rejects a failed analysis without an error", () => {
    const resource = itemAt(sampleResources(), 2);
    Reflect.deleteProperty(resource, "error");

    expect(issuePaths(resourceSchema, resource)).toEqual(["error"]);
  });

  test("rejects an error on an analyzed resource", () => {
    const resource = itemAt(sampleResources(), 0);
    resource.error = "Something broke";

    expect(issuePaths(resourceSchema, resource)).toEqual(["error"]);
  });

  test("rejects a publication date that isn't a date", () => {
    const resource = itemAt(sampleResources(), 0);
    resource.published = "September 2004";

    expect(issuePaths(resourceSchema, resource)).toEqual(["published"]);
  });

  test("rejects a resource linked from itself", () => {
    const resource = itemAt(sampleResources(), 0);
    resource.linkedFrom = resource.id;

    expect(issuePaths(resourceSchema, resource)).toEqual(["linkedFrom"]);
  });

  test("rejects a link from something that isn't a resource", () => {
    const resource = itemAt(sampleResources(), 0);
    resource.linkedFrom = "gl_a1b2c3d4";

    expect(issuePaths(resourceSchema, resource)).toEqual(["linkedFrom"]);
  });

  test("rejects a URL field on a note", () => {
    const resource = itemAt(sampleResources(), 1);
    Object.assign(resource, { url: "https://example.com" });

    expect(issuePaths(resourceSchema, resource)).toEqual([""]);
  });

  test("rejects an unknown kind", () => {
    const resource = itemAt(sampleResources(), 1);
    Object.assign(resource, { kind: "video" });

    expect(issuePaths(resourceSchema, resource)).not.toEqual([]);
  });
});
