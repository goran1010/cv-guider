import {
  DEFAULT_PACK_VERSION,
  emptyWorkspace,
  type Workspace,
} from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "../../test/render.tsx";
import { memoryStorage } from "../../workspace/memory-storage.ts";
import {
  STORAGE_KEY,
  createWorkspaceStore,
  type WorkspaceStore,
} from "../../workspace/store.ts";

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
  it("downloads a backup that holds the whole workspace", async () => {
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

  it("restores a backup only after confirmation", async () => {
    const backup = fixtureWorkspace("career-changer");
    const { store } = renderApp({ path: "/settings" });

    await chooseFile(JSON.stringify(backup));
    expect(
      await screen.findByText(/^Profile of Milica Stojanović, 1 CV/),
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

  it("says how many fields a backup needs fixed", async () => {
    const backup = emptyWorkspace();
    renderApp({ path: "/settings" });

    await chooseFile(JSON.stringify(backup));

    expect(await screen.findByText(/has 1 field to fix/)).toBeInTheDocument();
  });

  it.each([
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

  it("deletes all data only after confirmation", async () => {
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
      screen.getByRole("button", { name: "Delete all my data" }),
    );
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(aiSettingsStore.getState()).not.toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Yes, delete all my data" }),
    );

    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    expect(aiSettingsStore.getState()).toBeNull();
    expect(
      screen.getByText(/^Profile of no name yet, 0 CVs/),
    ).toBeInTheDocument();
  });

  describe("samples", () => {
    it("load with one click into an empty workspace", async () => {
      const { store } = renderApp({ path: "/settings" });

      await userEvent.click(screen.getByRole("button", { name: "Graduate" }));

      expect(
        await screen.findByText(/^Profile of Sam Carter/),
      ).toBeInTheDocument();
      expect(workspaceOf(store)).toMatchObject({
        drafts: fixtureWorkspace("graduate").drafts,
        defaultPackVersion: DEFAULT_PACK_VERSION,
      });
    });

    it("ask before replacing data", async () => {
      const workspace = fixtureWorkspace("graduate");
      const store = storeWith(workspace);
      renderApp({ path: "/settings", store });

      await userEvent.click(
        screen.getByRole("button", { name: "Career changer" }),
      );
      expect(workspaceOf(store)).toEqual(workspace);
      await userEvent.click(
        within(
          screen.getByRole("dialog", { name: "Load the career changer?" }),
        ).getByRole("button", { name: "Replace my data with it" }),
      );

      expect(
        await screen.findByText(/^Profile of Milica Stojanović/),
      ).toBeInTheDocument();
    });
  });
});
