import { describe, expect, test } from "vitest";
import { issuePaths, withChange } from "../../../../src/core/testing/issues.ts";
import {
  itemAt,
  sampleWorkspace,
} from "../../../../src/core/testing/samples.ts";
import {
  workspaceSchema,
  type Workspace,
} from "../../../../src/core/schemas/workspace.ts";

function workspaceIssues(
  change: (workspace: Workspace) => void = () => undefined,
) {
  return issuePaths(workspaceSchema, withChange(sampleWorkspace(), change));
}

describe("workspaceSchema", () => {
  test("accepts the sample workspace", () => {
    expect(workspaceIssues()).toEqual([]);
  });

  test.each<[string, (workspace: Workspace) => void, string]>([
    [
      "a newer schema version",
      (w) => {
        Object.assign(w, { schemaVersion: 2 });
      },
      "schemaVersion",
    ],
    [
      "an API key at the top level",
      (w) => {
        Object.assign(w, { apiKey: "test-key-not-real" });
      },
      "",
    ],
    [
      "an API key inside a draft's preferences",
      (w) => {
        Object.assign(itemAt(w.drafts).preferences, {
          apiKey: "test-key-not-real",
        });
      },
      "drafts.0.preferences",
    ],
    [
      "AI settings stored alongside the profile",
      (w) => {
        Object.assign(w.profile, {
          ai: { provider: "groq", apiKey: "test-key-not-real" },
        });
      },
      "profile",
    ],
    [
      "a resource ID used twice",
      (w) => {
        itemAt(w.resources, 1).id = itemAt(w.resources).id;
      },
      "resources.1.id",
    ],
    [
      "a draft ID used twice",
      (w) => {
        w.drafts.push({ ...itemAt(w.drafts), name: "Copy" });
      },
      "drafts.1.id",
    ],
  ])("rejects %s", (_case, change, path) => {
    expect(workspaceIssues(change)).toEqual([path]);
  });
});
