import { act, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderApp } from "../../../utils/render.tsx";
import { memoryStorage } from "../../../../src/utils/memoryStorage.ts";
import {
  STORAGE_KEY,
  createWorkspaceStore,
} from "../../../../src/utils/workspaceStore.ts";

function unreadableStore() {
  const storage = memoryStorage();
  storage.setItem(STORAGE_KEY, "{not json");
  return { storage, store: createWorkspaceStore(storage) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AppLayout", () => {
  test("shows the page under the navigation", () => {
    renderApp({ path: "/settings" });

    expect(
      screen.getByRole("link", { name: "Settings", current: "page" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeInTheDocument();
  });

  test.each(["/ai", "/data"])("leads from %s to the settings", (path) => {
    const { router } = renderApp({ path });

    expect(router.state.location.pathname).toBe("/settings");
  });

  test("says in the footer who made it and where to turn", () => {
    renderApp();

    const links = within(screen.getByRole("contentinfo")).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "https://github.com/goran1010",
      "https://github.com/goran1010/cv-guider",
      "https://github.com/goran1010/cv-guider/issues/new/choose",
      expect.stringMatching(/^mailto:/),
      "/privacy",
    ]);
  });

  test("leads from the footer to the privacy page", async () => {
    const { router } = renderApp();

    await userEvent.click(
      within(screen.getByRole("contentinfo")).getByRole("link", {
        name: "Privacy",
      }),
    );

    expect(router.state.location.pathname).toBe("/privacy");
    expect(
      screen.getByRole("heading", { level: 1, name: "Privacy" }),
    ).toBeInTheDocument();
  });

  test("skips to the page's heading from the first stop", async () => {
    renderApp({ path: "/settings" });

    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");

    expect(
      screen.getByRole("heading", { level: 1, name: "Settings" }),
    ).toHaveFocus();
  });

  test("starts the keyboard at a new page's heading", async () => {
    renderApp();

    await userEvent.click(
      within(screen.getByRole("navigation", { name: "Main" })).getByRole(
        "link",
        { name: "Settings" },
      ),
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Settings" }),
    ).toHaveFocus();
  });

  test("starts the keyboard where the address's #hash points", async () => {
    const { router } = renderApp();

    await act(() => router.navigate("/settings#ai"));

    expect(screen.getByRole("region", { name: "AI key" })).toHaveFocus();
  });

  test("shows a not-found page for unknown addresses", () => {
    renderApp({ path: "/nowhere" });

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
  });

  describe("when saved data can't be read", () => {
    test("shows the recovery screen instead of the page", () => {
      renderApp({ path: "/profile", store: unreadableStore().store });

      expect(
        screen.getByRole("heading", { name: "Your saved data can't be read" }),
      ).toBeInTheDocument();
      expect(screen.getByText("It isn't valid JSON.")).toBeInTheDocument();
    });

    test("downloads the saved text as it is", async () => {
      const createObjectURL = vi.spyOn(URL, "createObjectURL");
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockReturnValue();
      renderApp({ store: unreadableStore().store });

      await userEvent.click(
        screen.getByRole("button", { name: "Download it" }),
      );

      const blob = createObjectURL.mock.calls[0]?.[0];
      expect(blob instanceof Blob && (await blob.text())).toBe("{not json");
    });

    test("deletes it only after a second click", async () => {
      const { storage, store } = unreadableStore();
      renderApp({ path: "/profile", store });

      await userEvent.click(screen.getByRole("button", { name: "Start over" }));
      expect(storage.getItem(STORAGE_KEY)).toBe("{not json");

      await userEvent.click(
        screen.getByRole("button", { name: "Delete it and start over" }),
      );

      expect(storage.getItem(STORAGE_KEY)).toBeNull();
      expect(
        screen.getByRole("heading", { level: 1, name: "Your info" }),
      ).toBeInTheDocument();
    });
  });

  test("warns when the browser blocks storage", () => {
    renderApp({
      store: createWorkspaceStore(memoryStorage(), { persistent: false }),
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "changes last only until you close this tab",
    );
  });

  test("warns when a change couldn't be saved", async () => {
    const storage = memoryStorage();
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const { store } = renderApp({ store: createWorkspaceStore(storage) });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    act(() => {
      store.update((workspace) => workspace);
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Your last change couldn't be saved",
    );
  });
});
