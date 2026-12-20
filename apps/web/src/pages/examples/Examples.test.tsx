import { DEFAULT_PACK_VERSION } from "@cv-guider/core";
import {
  FIXTURE_PERSONAS,
  fixtureProfile,
  fixtureWorkspace,
} from "@cv-guider/core/testing/fixtures.ts";
import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadFile } from "../../files.ts";
import { storeWith, workspaceOf } from "../../test/render-with-store.tsx";
import { renderApp } from "../../test/render.tsx";
import { EXAMPLES } from "./examples.ts";

vi.mock("../../pdf/render.tsx", () => ({
  renderCvPdf: () => Promise.resolve(new Blob([])),
}));
vi.mock("../../files.ts", async (original) => ({
  ...(await original<typeof import("../../files.ts")>()),
  downloadFile: vi.fn(),
}));

afterEach(() => {
  vi.mocked(downloadFile).mockReset();
});

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

describe("the examples", () => {
  it("say who each one is", () => {
    expect(EXAMPLES.map(({ persona }) => persona)).toEqual(FIXTURE_PERSONAS);
    for (const { persona, about } of EXAMPLES) {
      expect(about).toContain(fixtureProfile(persona).basics.name);
    }
  });

  it("can be looked at, which changes nothing", async () => {
    const workspace = fixtureWorkspace("graduate");
    const { store } = renderApp({ path: "/cvs", store: storeWith(workspace) });

    await userEvent.click(
      screen.getByRole("link", { name: "See the CV: Career changer" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Example: Career changer" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Plain text" }));

    expect(
      within(screen.getByRole("complementary")).getByText(/./, {
        selector: "pre",
      }),
    ).toHaveTextContent("Milica Stojanović");
    expect(
      screen.queryByRole("group", { name: "Download" }),
    ).not.toBeInTheDocument();
    expect(workspaceOf(store)).toEqual(workspace);
  });

  it("aren't found under another name", async () => {
    renderApp({ path: "/cvs/examples/nobody" });

    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
  });

  it("load with one click when there's nothing to lose", async () => {
    const { store, router } = renderApp({ path: "/cvs" });

    await press("Try it out: Graduate");

    const { drafts } = fixtureWorkspace("graduate");
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(
        `/cvs/${drafts[0]?.id ?? ""}`,
      );
    });
    expect(workspaceOf(store)).toMatchObject({
      drafts,
      defaultPackVersion: DEFAULT_PACK_VERSION,
    });
  });

  describe("with data of one's own", () => {
    const NAME = "Try it out: Career changer";

    it("say that they replace it, and ask first", async () => {
      const workspace = fixtureWorkspace("graduate");
      const { store } = renderApp({
        path: "/cvs",
        store: storeWith(workspace),
      });
      expect(
        screen.getByText(/replaces your info, CVs and advice/),
      ).toBeInTheDocument();

      await press(NAME);
      expect(workspaceOf(store)).toEqual(workspace);
      await userEvent.click(
        screen.getByRole("checkbox", { name: "Download a backup first" }),
      );
      await press("Yes, replace it all");

      await waitFor(() => {
        expect(workspaceOf(store).profile.basics.name).toBe(
          "Milica Stojanović",
        );
      });
      expect(downloadFile).not.toHaveBeenCalled();
    });

    it("save a backup of it on the way", async () => {
      const workspace = fixtureWorkspace("graduate");
      const { store } = renderApp({
        path: "/cvs",
        store: storeWith(workspace),
      });

      await press(NAME);
      await press("Yes, replace it all");

      await waitFor(() => {
        expect(workspaceOf(store).profile.basics.name).toBe(
          "Milica Stojanović",
        );
      });
      expect(downloadFile).toHaveBeenCalledExactlyOnceWith(
        expect.stringMatching(/^cv-guider-backup-/),
        JSON.stringify(workspace, null, 2),
        "application/json",
      );
    });
  });
});
