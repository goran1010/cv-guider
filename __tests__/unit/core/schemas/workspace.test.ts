import { describe, expect, test } from "vitest";
import { issuePaths } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleWorkspace,
} from "../../../../src/core/testing/samples.ts";
import { workspaceSchema } from "../../../../src/core/schemas/workspace.ts";

describe("workspaceSchema", () => {
  test("accepts the sample workspace", () => {
    expect(issuePaths(workspaceSchema, sampleWorkspace())).toEqual([]);
  });

  test("rejects a newer schema version", () => {
    const workspace = sampleWorkspace();
    Object.assign(workspace, { schemaVersion: 2 });

    expect(issuePaths(workspaceSchema, workspace)).toEqual(["schemaVersion"]);
  });

  test("rejects an API key at the top level", () => {
    const workspace = sampleWorkspace();
    Object.assign(workspace, { apiKey: "test-key-not-real" });

    expect(issuePaths(workspaceSchema, workspace)).toEqual([""]);
  });

  test("rejects an API key inside a draft's preferences", () => {
    const workspace = sampleWorkspace();
    Object.assign(itemAt(workspace.drafts).preferences, {
      apiKey: "test-key-not-real",
    });

    expect(issuePaths(workspaceSchema, workspace)).toEqual([
      "drafts.0.preferences",
    ]);
  });

  test("rejects AI settings stored alongside the profile", () => {
    const workspace = sampleWorkspace();
    Object.assign(workspace.profile, {
      ai: { provider: "groq", apiKey: "test-key-not-real" },
    });

    expect(issuePaths(workspaceSchema, workspace)).toEqual(["profile"]);
  });

  test("rejects a resource ID used twice", () => {
    const workspace = sampleWorkspace();
    itemAt(workspace.resources, 1).id = itemAt(workspace.resources).id;

    expect(issuePaths(workspaceSchema, workspace)).toEqual(["resources.1.id"]);
  });

  test("rejects a draft ID used twice", () => {
    const workspace = sampleWorkspace();
    workspace.drafts.push({ ...itemAt(workspace.drafts), name: "Copy" });

    expect(issuePaths(workspaceSchema, workspace)).toEqual(["drafts.1.id"]);
  });
});
