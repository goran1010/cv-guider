import { describe, expect, test } from "vitest";
import {
  FIXTURE_PERSONAS,
  fixtureWorkspace,
} from "../../../src/core/testing/fixtures.ts";
import { profileItemNames } from "../../../src/core/profileItems.ts";
import { itemAt, sampleWorkspace } from "../../../src/core/testing/samples.ts";
import { JOB_DESCRIPTION_MAX_LENGTH } from "../../../src/core/schemas/preferences.ts";
import type { Workspace } from "../../../src/core/schemas/workspace.ts";
import {
  clearProfile,
  draftsUsingItem,
  emptyProfile,
  emptyWorkspace,
  isEmptyProfile,
  readWorkspace,
  removeProfileItem,
} from "../../../src/core/workspace.ts";

// the sample workspace as saved data, to change in ways its type doesn't allow
function plainWorkspace(): Record<string, unknown> {
  const workspace: unknown = JSON.parse(JSON.stringify(sampleWorkspace()));
  return workspace as Record<string, unknown>;
}

function paths(result: ReturnType<typeof readWorkspace>): string[] {
  return result.issues.map((issue) => issue.path.join("."));
}

describe("emptyWorkspace", () => {
  test("is readable, missing only the name", () => {
    const result = readWorkspace(
      emptyWorkspace(new Date("2026-12-15T12:00:00Z")),
    );

    expect(result.readable).toBe(true);
    expect(paths(result)).toEqual(["profile.basics.name"]);
  });

  test("is stamped with the given time", () => {
    expect(emptyWorkspace(new Date("2026-12-15T12:00:00Z")).updatedAt).toBe(
      "2026-12-15T12:00:00.000Z",
    );
  });
});

describe("isEmptyProfile", () => {
  test("is true only while nothing is filled in", () => {
    const named = emptyProfile();
    named.basics.name = "J";

    expect(isEmptyProfile(emptyProfile())).toBe(true);
    expect(isEmptyProfile(named)).toBe(false);
    expect(isEmptyProfile({ ...emptyProfile(), notes: "Remote only" })).toBe(
      false,
    );
  });
});

describe("readWorkspace", () => {
  test.each(FIXTURE_PERSONAS)(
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
    test("a blank required field", () => {
      const workspace = sampleWorkspace();
      itemAt(workspace.profile.work).role = " ";

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual(["profile.work.0.role"]);
    });

    test("a half-typed date", () => {
      const workspace = sampleWorkspace();
      itemAt(workspace.profile.work).startDate = "2023-1";

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual(["profile.work.0.startDate"]);
    });

    test("an end before the start", () => {
      const workspace = sampleWorkspace();
      const job = itemAt(workspace.profile.work);
      job.startDate = "2024-05";
      job.endDate = "2023";

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual(["profile.work.0.endDate"]);
    });

    test("a job description over its limit", () => {
      const workspace = sampleWorkspace();
      itemAt(workspace.drafts).preferences.jobDescription = "a".repeat(
        JOB_DESCRIPTION_MAX_LENGTH + 1,
      );

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual(["drafts.0.preferences.jobDescription"]);
    });

    test("a malformed link", () => {
      const workspace = sampleWorkspace();
      workspace.profile.basics.links.push({ label: "Site", url: "site" });

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual(["profile.basics.links.2.url"]);
    });

    test("a malformed email", () => {
      const workspace = sampleWorkspace();
      workspace.profile.basics.email = "alex@";

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual(["profile.basics.email"]);
    });

    test("a photo that isn't a JPEG", () => {
      const workspace = sampleWorkspace();
      workspace.profile.basics.photo = "data:image/gif;base64,R0lGOD==";

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual(["profile.basics.photo"]);
    });

    test("a half-typed date in a union of date formats", () => {
      const workspace = sampleWorkspace();
      itemAt(workspace.resources).published = "2004-0";

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual(["resources.0.published"]);
    });

    test("a duplicate ID", () => {
      const workspace = sampleWorkspace();
      workspace.profile.work.push({ ...itemAt(workspace.profile.work) });

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(true);
      expect(paths(result)).toEqual(["profile.work.1.id"]);
    });

    test("returns the data as it was given", () => {
      const workspace = sampleWorkspace();
      itemAt(workspace.profile.work).role = "";

      const result = readWorkspace(workspace);

      expect(result.readable && result.workspace).toBe(workspace);
    });
  });

  describe("refuses data with another shape and returns only the shape issues", () => {
    test("a wrong type", () => {
      const workspace = plainWorkspace();
      workspace["drafts"] = "none";

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(false);
      expect(paths(result)).toEqual(["drafts"]);
    });

    test("a missing field", () => {
      const workspace = plainWorkspace();
      delete workspace["guidelines"];

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(false);
      expect(paths(result)).toEqual(["guidelines"]);
    });

    test("an unknown field", () => {
      const workspace = plainWorkspace();
      workspace["extra"] = true;

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(false);
      expect(paths(result)).toEqual([""]);
    });

    test("another schema version", () => {
      const workspace = plainWorkspace();
      workspace["schemaVersion"] = 2;

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(false);
      expect(paths(result)).toEqual(["schemaVersion"]);
    });

    test("an unknown section kind", () => {
      const workspace = sampleWorkspace();
      const draft = itemAt(workspace.drafts);
      Object.assign(itemAt(draft.sections), { kind: "hobbies" });

      const result = readWorkspace(workspace);

      expect(result.readable).toBe(false);
      expect(paths(result)).toEqual(["drafts.0.sections.0.kind"]);
    });

    test("leaves content issues out when the shape is wrong too", () => {
      const workspace = plainWorkspace();
      workspace["drafts"] = "none";
      const profile = workspace["profile"] as Workspace["profile"];
      itemAt(profile.work).role = "";

      const result = readWorkspace(workspace);

      expect(paths(result)).toEqual(["drafts"]);
    });

    test.each([null, "workspace", 42, []])("%j", (value) => {
      expect(readWorkspace(value).readable).toBe(false);
    });
  });
});

describe("profile item removal", () => {
  const NOW = new Date("2026-12-15T12:00:00.000Z");

  function withSecondDraft() {
    const workspace = fixtureWorkspace("career-changer");
    const { approach, ...draft } = itemAt(workspace.drafts);
    workspace.drafts.push({ ...draft, id: "draft_ms000002", sections: [] });
    return workspace;
  }

  function references(workspace: Workspace, itemId: string): number {
    return JSON.stringify(workspace).split(`"${itemId}"`).length - 1;
  }

  test("finds the drafts that use an item", () => {
    const workspace = withSecondDraft();

    expect(
      draftsUsingItem(workspace, "work_ms000001").map((draft) => draft.id),
    ).toEqual(["draft_ms000001"]);
    expect(draftsUsingItem(workspace, "work_unknown1")).toEqual([]);
  });

  test("counts a missing-info question about the item as a use", () => {
    const workspace = fixtureWorkspace("career-changer");
    itemAt(workspace.drafts).sections = [];

    expect(draftsUsingItem(workspace, "proj_ms000001")).toHaveLength(1);
  });

  test.each([
    "work_ms000001",
    "proj_ms000001",
    "edu_ms000002",
    "cert_ms000001",
    "skill_ms000002",
    "lang_ms000003",
  ])("removes %s from the profile and every draft", (itemId) => {
    const workspace = withSecondDraft();
    expect(references(workspace, itemId)).toBeGreaterThan(1);

    const result = removeProfileItem(workspace, itemId, NOW);

    expect(references(result, itemId)).toBe(0);
    expect(readWorkspace(result).issues).toEqual([]);
  });

  test("takes the item out of a suggestion too", () => {
    const workspace = fixtureWorkspace("career-changer");
    const draft = itemAt(workspace.drafts);
    const { profile } = workspace;
    draft.suggestion = {
      sections: draft.sections,
      offeredItems: profile.work.map(({ id }) => id),
    };

    const result = removeProfileItem(workspace, "work_ms000001", NOW);

    expect(references(result, "work_ms000001")).toBe(0);
    expect(itemAt(result.drafts).suggestion?.sections).toHaveLength(
      draft.sections.length,
    );
  });

  test("keeps a missing-info question but drops its link to the item", () => {
    const result = removeProfileItem(
      fixtureWorkspace("career-changer"),
      "proj_ms000001",
      NOW,
    );

    expect(itemAt(result.drafts).approach?.missingInfo).toEqual([
      {
        question:
          "Is the practice test suite's repository public, so it can be linked?",
      },
      { question: "Are you open to roles that need some travel?" },
    ]);
  });

  test("stamps only the drafts it changed", () => {
    const workspace = withSecondDraft();

    const result = removeProfileItem(workspace, "work_ms000001", NOW);

    expect(result.drafts[0]?.updatedAt).toBe(NOW.toISOString());
    expect(result.drafts[1]?.updatedAt).toBe(workspace.drafts[1]?.updatedAt);
  });

  test("changes nothing for an unknown item", () => {
    const workspace = withSecondDraft();

    expect(removeProfileItem(workspace, "work_unknown1", NOW)).toEqual(
      workspace,
    );
  });

  test("can take all of them, which leaves a CV with only its own text", () => {
    const workspace = fixtureWorkspace("career-changer");
    const draft = itemAt(workspace.drafts);

    const result = clearProfile(workspace, NOW);

    expect(isEmptyProfile(result.profile)).toBe(true);
    for (const itemId of profileItemNames(workspace.profile).keys()) {
      expect(references(result, itemId)).toBe(0);
    }
    expect(itemAt(result.drafts)).toMatchObject({
      name: draft.name,
      headline: draft.headline,
      summary: draft.summary,
      updatedAt: NOW.toISOString(),
    });
    expect(result.guidelines).toEqual(workspace.guidelines);
    expect(readWorkspace(result).issues.map(({ path }) => path)).toEqual([
      ["profile", "basics", "name"],
    ]);
  });
});
