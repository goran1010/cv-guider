import { describe, expect, test, vi } from "vitest";
import {
  emptyWorkspace,
  newDraft,
  newWorkspace,
  type Workspace,
} from "../../../src/core/index.ts";
import {
  fixtureDraft,
  fixtureWorkspace,
} from "../../../src/core/testing/fixtures.ts";
import { memoryStorage } from "../../../src/utils/memoryStorage.ts";
import {
  STORAGE_KEY,
  createWorkspaceStore,
} from "../../../src/utils/workspaceStore.ts";

const NOW = new Date("2026-12-15T12:00:00.000Z");
const now = () => NOW;

function storageWith(value: unknown): Storage {
  const storage = memoryStorage();
  storage.setItem(
    STORAGE_KEY,
    typeof value === "string" ? value : JSON.stringify(value),
  );
  return storage;
}

function saved(storage: Storage): unknown {
  const raw = storage.getItem(STORAGE_KEY);
  return raw === null ? null : JSON.parse(raw);
}

function renamed(name: string) {
  return (workspace: Workspace): Workspace => ({
    ...workspace,
    profile: {
      ...workspace.profile,
      basics: { ...workspace.profile.basics, name },
    },
  });
}

function readyWorkspace(store: ReturnType<typeof createWorkspaceStore>) {
  const state = store.getState();
  if (state.status !== "ready") throw new Error("expected a ready store");
  return state.workspace;
}

describe("createWorkspaceStore", () => {
  test("starts with the default guidelines and writes nothing until a change", () => {
    const storage = memoryStorage();
    const store = createWorkspaceStore(storage, { now });

    expect(store.getState()).toEqual({
      status: "ready",
      workspace: newWorkspace(NOW),
      saveFailed: false,
    });
    expect(storage.length).toBe(0);
  });

  test("saves every change, stamped with the time", () => {
    const storage = memoryStorage();
    const store = createWorkspaceStore(storage, { now });

    store.update(renamed("Jordan Ellis"));

    const workspace = readyWorkspace(store);
    expect(workspace.profile.basics.name).toBe("Jordan Ellis");
    expect(workspace.updatedAt).toBe(NOW.toISOString());
    expect(saved(storage)).toEqual(workspace);
  });

  test("tells subscribers about changes until they unsubscribe", () => {
    const store = createWorkspaceStore(memoryStorage(), { now });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.update(renamed("A"));
    unsubscribe();
    store.update(renamed("B"));

    expect(listener).toHaveBeenCalledTimes(1);
  });

  test("takes a change in the profile over into a CV nobody changed", () => {
    const { profile } = fixtureWorkspace("graduate");
    const store = createWorkspaceStore(
      storageWith({
        ...emptyWorkspace(NOW),
        profile,
        drafts: [newDraft(profile, { name: "New" })],
      }),
      { now },
    );

    store.update((workspace) => ({
      ...workspace,
      profile: {
        ...workspace.profile,
        projects: workspace.profile.projects.map((project) => ({
          ...project,
          highlights: ["Used by 900 students"],
        })),
      },
    }));

    expect(JSON.stringify(readyWorkspace(store).drafts)).toContain(
      "Used by 900 students",
    );
  });

  test("marks what's somebody's own in a workspace saved before there were marks", () => {
    const draft = fixtureDraft("graduate");
    const store = createWorkspaceStore(
      storageWith({ ...fixtureWorkspace("graduate"), drafts: [draft] }),
      { now },
    );

    expect(readyWorkspace(store)).toEqual(fixtureWorkspace("graduate"));
    expect(readyWorkspace(store).drafts).not.toEqual([draft]);
  });

  test("loads a saved workspace", () => {
    const workspace = fixtureWorkspace("graduate");

    const store = createWorkspaceStore(storageWith(workspace), { now });

    expect(readyWorkspace(store)).toEqual(workspace);
  });

  test("loads a saved workspace with content issues as it is", () => {
    const workspace = { ...emptyWorkspace(NOW), updatedAt: "not a time" };

    const store = createWorkspaceStore(storageWith(workspace), { now });

    expect(readyWorkspace(store)).toEqual(workspace);
  });

  describe("with saved data it can't read", () => {
    test.each([
      ["text that isn't JSON", "{not json", false],
      ["JSON of another shape", { schemaVersion: 99 }, true],
    ])("keeps %s untouched until the user decides", (_, value, hasIssues) => {
      const storage = storageWith(value);
      const raw = storage.getItem(STORAGE_KEY);

      const store = createWorkspaceStore(storage, { now });
      store.update(renamed("Jordan Ellis"));

      const state = store.getState();
      expect(state).toMatchObject({ status: "unreadable", raw });
      expect(state.status === "unreadable" && state.issues !== null).toBe(
        hasIssues,
      );
      expect(storage.getItem(STORAGE_KEY)).toBe(raw);
    });

    test("starts over on reset", () => {
      const storage = storageWith("{not json");
      const store = createWorkspaceStore(storage, { now });

      store.reset();

      expect(readyWorkspace(store)).toEqual(newWorkspace(NOW));
      expect(storage.length).toBe(0);
    });

    test("takes an imported workspace in its place", () => {
      const storage = storageWith("{not json");
      const store = createWorkspaceStore(storage, { now });
      const workspace = fixtureWorkspace("career-changer");

      store.replace(workspace);

      expect(readyWorkspace(store)).toEqual(workspace);
      expect(saved(storage)).toEqual(workspace);
    });
  });

  test("deletes the saved workspace on reset", () => {
    const storage = storageWith(fixtureWorkspace("graduate"));
    const store = createWorkspaceStore(storage, { now });

    store.reset();

    expect(readyWorkspace(store)).toEqual(newWorkspace(NOW));
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  test("keeps the change in memory and says so when saving fails", () => {
    const storage = memoryStorage();
    const store = createWorkspaceStore(storage, { now });
    const setItem = vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    store.update(renamed("Jordan Ellis"));

    expect(store.getState()).toMatchObject({ saveFailed: true });
    expect(readyWorkspace(store).profile.basics.name).toBe("Jordan Ellis");

    setItem.mockRestore();
    store.update(renamed("Jordan Ellis"));

    expect(store.getState()).toMatchObject({ saveFailed: false });
  });

  test("reloads what another tab saved", () => {
    const storage = memoryStorage();
    const store = createWorkspaceStore(storage, { now });
    const other = createWorkspaceStore(storage, { now });
    const listener = vi.fn();
    store.subscribe(listener);

    other.update(renamed("From the other tab"));
    store.reload();

    expect(readyWorkspace(store).profile.basics.name).toBe(
      "From the other tab",
    );
    expect(listener).toHaveBeenCalledOnce();
  });
});
