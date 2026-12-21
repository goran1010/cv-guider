import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { emptyWorkspace, type Workspace } from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { renderApp } from "../../../utils/render.tsx";
import { memoryStorage } from "../../../../src/utils/memoryStorage.ts";
import {
  STORAGE_KEY,
  createWorkspaceStore,
  type WorkspaceStore,
} from "../../../../src/utils/workspaceStore.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

function storeWith(workspace: Workspace): WorkspaceStore {
  const storage = memoryStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify(workspace));
  return createWorkspaceStore(storage);
}

function workspaceOf(store: WorkspaceStore): Workspace {
  const state = store.getState();
  if (state.status !== "ready") throw new Error("expected a ready store");
  return state.workspace;
}

async function chooseFile(content: string, name = "backup.json") {
  await userEvent.upload(
    screen.getByLabelText("Backup file"),
    new File([content], name, { type: "application/json" }),
  );
}

describe("SettingsPage", () => {
  test("downloads a backup that holds the whole workspace", async () => {
    const workspace = fixtureWorkspace("self-taught-developer");
    const createObjectURL = vi.spyOn(URL, "createObjectURL");
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    renderApp({ path: "/settings", store: storeWith(workspace) });

    await userEvent.click(
      screen.getByRole("button", { name: "Download a backup" }),
    );

    const blob = createObjectURL.mock.calls[0]?.[0];
    const text = blob instanceof Blob ? await blob.text() : "";
    expect(JSON.parse(text)).toEqual(workspace);
    expect(names).toEqual([
      expect.stringMatching(/^cv-guider-backup-\d{4}-\d{2}-\d{2}\.json$/),
    ]);
  });

  test("restores a backup only after confirmation", async () => {
    const backup = fixtureWorkspace("career-changer");
    const { store } = renderApp({ path: "/settings" });

    await chooseFile(JSON.stringify(backup));
    expect(
      await screen.findByText(/^Milica Stojanović, 1 CV/),
    ).toBeInTheDocument();
    expect(workspaceOf(store).profile.basics.name).toBe("");

    await userEvent.click(
      screen.getByRole("button", { name: "Restore this backup" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Replace my data with it" }),
    );

    expect(workspaceOf(store)).toEqual(backup);
    expect(screen.getByText(/^Restored/)).toBeInTheDocument();
  });

  test("says how many fields a backup needs fixed", async () => {
    const backup = emptyWorkspace();
    renderApp({ path: "/settings" });

    await chooseFile(JSON.stringify(backup));

    expect(await screen.findByText(/has 1 field to fix/)).toBeInTheDocument();
  });

  test.each([
    ["text that isn't JSON", "{not json", "This file isn't a CVGuider backup."],
    [
      "JSON of another shape",
      JSON.stringify({ name: "x" }),
      "This file isn't a CVGuider backup.",
    ],
    [
      "a newer version's backup",
      JSON.stringify({ ...emptyWorkspace(), schemaVersion: 2 }),
      "This backup was made by a newer version of CVGuider. Reload the page to get it, then try again.",
    ],
  ])("refuses %s", async (_, content, message) => {
    const workspace = fixtureWorkspace("graduate");
    const store = storeWith(workspace);
    renderApp({ path: "/settings", store });

    await chooseFile(content);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(workspaceOf(store)).toEqual(workspace);
  });

  test("resets everything only after confirmation", async () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify(fixtureWorkspace("graduate")));
    const { aiSettingsStore } = renderApp({
      path: "/settings",
      store: createWorkspaceStore(storage),
    });
    aiSettingsStore.save({
      provider: "groq",
      apiKey: "gsk_test",
      model: "openai/gpt-oss-120b",
      remember: true,
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Reset everything" }),
    );
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(aiSettingsStore.getState()).not.toBeNull();
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Download a backup first" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Yes, reset everything" }),
    );

    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    expect(aiSettingsStore.getState()).toBeNull();
    expect(screen.getByText(/^No name yet, 0 CVs/)).toBeInTheDocument();
    expect(
      screen.getByText("Everything is as on your first visit."),
    ).toBeInTheDocument();
  });
});
