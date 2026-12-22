import { describe, expect, test } from "vitest";
import {
  recommendationsLost,
  removeGuideline,
  removeSource,
} from "../../../../src/core/guidance.ts";
import type { Workspace } from "../../../../src/core/schemas/workspace.ts";
import {
  FIXTURE_PERSONAS,
  fixtureWorkspace,
} from "../../../../src/core/testing/fixtures.ts";
import { itemAt } from "../../../../src/core/testing/samples.ts";
import {
  emptyWorkspace,
  readWorkspace,
} from "../../../../src/core/workspace.ts";
import {
  DEFAULT_PACK_VERSION,
  defaultPack,
} from "../../../../src/core/defaultPack/defaultPack.ts";
import {
  declineDefaultPack,
  defaultPackChanges,
  hasOwnGuidance,
  newWorkspace,
  restoreDefaultPack,
  shouldOfferDefaultPack,
  type DefaultPackChanges,
} from "../../../../src/core/defaultPack/workspacePack.ts";

const NOW = new Date("2026-12-20T12:00:00.000Z");
const LESSON = "res_dp000001";
const ONE_PAGE = "gl_dp000107";
const NO_CHANGES = {
  sources: 0,
  guidelines: 0,
  reworded: 0,
  switched: 0,
  dropped: 0,
};

const ownGuideline = {
  id: "gl_own00001",
  text: "Never mention the bakery",
  category: "content",
  origin: "user",
  enabled: true,
} as const;

// a changed default pack that restoring sets back to how it came
function expectRestorable(
  changed: Workspace,
  changes: Partial<DefaultPackChanges>,
) {
  expect(defaultPackChanges(changed)).toEqual({ ...NO_CHANGES, ...changes });
  expect(hasOwnGuidance(changed)).toBe(true);
  expect(restoreDefaultPack(changed, NOW)).toEqual(newWorkspace(NOW));
}

describe("newWorkspace", () => {
  test("is readable, and holds the default pack with its version", () => {
    const workspace = newWorkspace(NOW);

    expect(readWorkspace(workspace)).toMatchObject({
      readable: true,
      issues: [{ path: ["profile", "basics", "name"] }],
    });
    expect(workspace).toEqual({
      ...emptyWorkspace(NOW),
      ...defaultPack(),
      defaultPackVersion: DEFAULT_PACK_VERSION,
    });
  });

  test("has nothing to restore and nothing to lose", () => {
    expect(defaultPackChanges(newWorkspace(NOW))).toEqual(NO_CHANGES);
    expect(hasOwnGuidance(newWorkspace(NOW))).toBe(false);
  });
});

describe("shouldOfferDefaultPack", () => {
  test("offers it to a workspace from before there was one", () => {
    expect(shouldOfferDefaultPack(emptyWorkspace(NOW))).toBe(true);
  });

  test.each<[string, Workspace]>([
    ["a new workspace", newWorkspace(NOW)],
    ["one that took it", restoreDefaultPack(emptyWorkspace(NOW), NOW)],
    ["one that turned it down", declineDefaultPack(emptyWorkspace(NOW))],
    ["one with default sources already", fixtureWorkspace("graduate")],
  ])("doesn't offer it to %s", (_, workspace) => {
    expect(shouldOfferDefaultPack(workspace)).toBe(false);
  });
});

describe("restoreDefaultPack", () => {
  test("brings back a deleted guideline", () => {
    const changed = removeGuideline(newWorkspace(NOW), ONE_PAGE, NOW);

    expectRestorable(changed, { guidelines: 1 });
  });

  test("brings back a deleted lesson, with its article under it again", () => {
    const changed = removeSource(newWorkspace(NOW), LESSON, {
      withLinked: false,
      now: NOW,
    });
    const lessonGuidelines = defaultPack().guidelines.filter(
      ({ resourceId }) => resourceId === LESSON,
    );

    expectRestorable(changed, {
      sources: 1,
      guidelines: lessonGuidelines.length,
    });
  });

  test("gives an edited guideline its own text back", () => {
    const workspace = newWorkspace(NOW);
    const changed: Workspace = {
      ...workspace,
      guidelines: workspace.guidelines.map((entry) =>
        entry.id === ONE_PAGE
          ? { ...entry, text: "Two pages are fine" }
          : entry,
      ),
    };

    expectRestorable(changed, { reworded: 1 });
  });

  test("turns a guideline on again", () => {
    const workspace = newWorkspace(NOW);
    const changed: Workspace = {
      ...workspace,
      guidelines: workspace.guidelines.map((entry) =>
        entry.id === ONE_PAGE ? { ...entry, enabled: false } : entry,
      ),
    };

    expectRestorable(changed, { switched: 1 });
  });

  test("leaves the person's own guidance alone", () => {
    const workspace = newWorkspace(NOW);
    workspace.guidelines.unshift(ownGuideline);

    expect(hasOwnGuidance(workspace)).toBe(true);
    expect(defaultPackChanges(workspace)).toEqual(NO_CHANGES);
    expect(restoreDefaultPack(workspace, NOW).guidelines.at(-1)).toEqual(
      ownGuideline,
    );
  });

  test("takes out default guidelines the pack doesn't have, also from saved approaches", () => {
    const before = fixtureWorkspace("self-taught-developer");
    const old = "gl_dp999901";
    itemAt(before.guidelines, 0).id = old;
    itemAt(itemAt(before.drafts).approach?.recommendations ?? []).basis = {
      guidelineIds: [old],
      preferences: false,
      general: false,
    };
    expect(defaultPackChanges(before).dropped).toBe(1);

    const after = restoreDefaultPack(before, NOW);

    expect(readWorkspace(after).issues).toEqual([]);
    expect(JSON.stringify(after)).not.toContain(old);
    expect(recommendationsLost(before, after)).toBe(1);
  });

  test.each(FIXTURE_PERSONAS)(
    "keeps the whole approach of the %s sample",
    (persona) => {
      const fixture = fixtureWorkspace(persona);
      const sample = restoreDefaultPack(fixture, NOW);

      expect(readWorkspace(sample).issues).toEqual([]);
      expect(sample.drafts).toEqual(fixture.drafts);
      const ids = new Set(sample.guidelines.map(({ id }) => id));
      const used = sample.drafts.flatMap(({ approach }) =>
        [
          ...(approach?.recommendations ?? []).map(({ basis }) => basis),
          ...(approach?.conflicts ?? []),
        ].flatMap(({ guidelineIds }) => guidelineIds),
      );
      expect(used.filter((id) => !ids.has(id))).toEqual([]);
    },
  );
});

describe("hasOwnGuidance", () => {
  test("counts no guidance at all as nothing to lose", () => {
    expect(hasOwnGuidance(declineDefaultPack(emptyWorkspace(NOW)))).toBe(false);
  });
});
