import { describe, expect, it } from "vitest";
import { FIXTURE_PERSONAS, fixtureWorkspace } from "./testing/fixtures.ts";
import { withChange } from "./testing/issues.ts";
import { itemAt, sampleWorkspace } from "./testing/samples.ts";
import type { Workspace } from "./schemas/workspace.ts";
import { emptyWorkspace, readWorkspace } from "./workspace.ts";

function read(change: (workspace: Record<string, unknown>) => void) {
  const workspace: unknown = JSON.parse(JSON.stringify(sampleWorkspace()));
  return readWorkspace(
    withChange(workspace as Record<string, unknown>, change),
  );
}

function changed(change: (workspace: Workspace) => void) {
  return readWorkspace(withChange(sampleWorkspace(), change));
}

function paths(result: ReturnType<typeof readWorkspace>): string[] {
  return result.issues.map((issue) => issue.path.join("."));
}

describe("emptyWorkspace", () => {
  it("is readable, missing only the name", () => {
    const result = readWorkspace(
      emptyWorkspace(new Date("2026-12-15T12:00:00Z")),
    );

    expect(result.readable).toBe(true);
    expect(paths(result)).toEqual(["profile.basics.name"]);
  });

  it("is stamped with the given time", () => {
    expect(emptyWorkspace(new Date("2026-12-15T12:00:00Z")).updatedAt).toBe(
      "2026-12-15T12:00:00.000Z",
    );
  });
});

describe("readWorkspace", () => {
  it.each(FIXTURE_PERSONAS)(
    "reads the %s fixture with no issues",
    (persona) => {
      const workspace = fixtureWorkspace(persona);

      expect(readWorkspace(workspace)).toEqual({
        readable: true,
        workspace,
        issues: [],
      });
    },
  );

  describe("reads data with content issues and returns them", () => {
    it.each<[string, (workspace: Workspace) => void, string]>([
      [
        "a blank required field",
        (workspace) => {
          itemAt(workspace.profile.work).role = " ";
        },
        "profile.work.0.role",
      ],
      [
        "a half-typed date",
        (workspace) => {
          itemAt(workspace.profile.work).startDate = "2023-1";
        },
        "profile.work.0.startDate",
      ],
      [
        "an end before the start",
        (workspace) => {
          const job = itemAt(workspace.profile.work);
          job.startDate = "2024-05";
          job.endDate = "2023";
        },
        "profile.work.0.endDate",
      ],
      [
        "a malformed link",
        (workspace) => {
          workspace.profile.basics.links.push({ label: "Site", url: "site" });
        },
        "profile.basics.links.2.url",
      ],
      [
        "a malformed email",
        (workspace) => {
          workspace.profile.basics.email = "alex@";
        },
        "profile.basics.email",
      ],
      [
        "a half-typed date in a union of date formats",
        (workspace) => {
          itemAt(workspace.resources).published = "2004-0";
        },
        "resources.0.published",
      ],
      [
        "a duplicate ID",
        (workspace) => {
          workspace.profile.work.push({ ...itemAt(workspace.profile.work) });
        },
        "profile.work.1.id",
      ],
    ])("%s", (_, change, path) => {
      const result = changed(change);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual([path]);
    });

    it("returns the data as it was given", () => {
      const workspace = withChange(sampleWorkspace(), (value) => {
        itemAt(value.profile.work).role = "";
      });

      const result = readWorkspace(workspace);

      expect(result.readable && result.workspace).toBe(workspace);
    });
  });

  describe("refuses data with another shape and returns only the shape issues", () => {
    it.each<[string, (workspace: Record<string, unknown>) => void, string]>([
      [
        "a wrong type",
        (workspace) => {
          workspace["drafts"] = "none";
        },
        "drafts",
      ],
      [
        "a missing field",
        (workspace) => {
          delete workspace["guidelines"];
        },
        "guidelines",
      ],
      [
        "an unknown field",
        (workspace) => {
          workspace["extra"] = true;
        },
        "",
      ],
      [
        "another schema version",
        (workspace) => {
          workspace["schemaVersion"] = 2;
        },
        "schemaVersion",
      ],
    ])("%s", (_, change, path) => {
      const result = read(change);

      expect(result.readable).toBe(false);
      expect(paths(result)).toEqual([path]);
    });

    it("an unknown section kind", () => {
      const result = changed((workspace) => {
        const draft = itemAt(workspace.drafts);
        Object.assign(itemAt(draft.sections), { kind: "hobbies" });
      });

      expect(result.readable).toBe(false);
      expect(paths(result)).toEqual(["drafts.0.sections.0.kind"]);
    });

    it("leaves content issues out when the shape is wrong too", () => {
      const result = read((workspace) => {
        workspace["drafts"] = "none";
        const profile = workspace["profile"] as Workspace["profile"];
        itemAt(profile.work).role = "";
      });

      expect(paths(result)).toEqual(["drafts"]);
    });

    it.each([null, "workspace", 42, []])("%j", (value) => {
      expect(readWorkspace(value).readable).toBe(false);
    });
  });
});
