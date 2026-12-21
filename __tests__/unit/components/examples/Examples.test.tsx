import { act, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { DEFAULT_PACK_VERSION } from "../../../../src/core/index.ts";
import {
  FIXTURE_PERSONAS,
  fixtureProfile,
  fixtureWorkspace,
} from "../../../../src/core/testing/fixtures.ts";
import { downloadFile } from "../../../../src/utils/files.ts";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { renderApp } from "../../../utils/render.tsx";
import { EXAMPLES } from "../../../../src/components/examples/utils/examples.ts";

vi.mock("../../../../src/components/CvPdf/utils/render.tsx", () => ({
  renderCvPdf: () => Promise.resolve(new Blob([])),
}));
vi.mock("../../../../src/utils/files.ts", async (original) => ({
  ...(await original<typeof import("../../../../src/utils/files.ts")>()),
  downloadFile: vi.fn(),
}));

afterEach(() => {
  vi.mocked(downloadFile).mockReset();
});

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

describe("the examples", () => {
  test("say who each one is", () => {
    expect(EXAMPLES.map(({ persona }) => persona)).toEqual(FIXTURE_PERSONAS);
    for (const { persona, about } of EXAMPLES) {
      expect(about).toContain(fixtureProfile(persona).basics.name);
    }
  });

  test("can be looked at, which changes nothing", async () => {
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

  test("aren't found under another name", async () => {
    renderApp({ path: "/cvs/examples/nobody" });

    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
  });

  describe("with nothing of one's own", () => {
    const { drafts } = fixtureWorkspace("graduate");

    async function tryGraduate() {
      const app = renderApp({ path: "/cvs" });
      await press("Try it out: Graduate");
      await press("Fill it in");
      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe(
          `/cvs/${drafts[0]?.id ?? ""}`,
        );
      });
      return app;
    }

    test("say what gets filled in, without offering a backup", async () => {
      const { store } = renderApp({ path: "/cvs" });
      const before = workspaceOf(store);

      await press("Try it out: Graduate");

      expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
        /Placeholder data .* goes into Your info, Advice and CVs.* nothing is lost/,
      );
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      await press("Cancel");
      expect(workspaceOf(store)).toBe(before);
    });

    test("load and open the CV", async () => {
      const { store } = await tryGraduate();

      expect(workspaceOf(store)).toMatchObject({
        drafts,
        defaultPackVersion: DEFAULT_PACK_VERSION,
      });
    });

    test("take each other's place the same way", async () => {
      const { store, router } = await tryGraduate();
      await act(() => router.navigate("/cvs"));

      await press("Try it out: Career changer");

      expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
        /takes the place of the example/,
      );
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      await press("Fill it in");
      await waitFor(() => {
        expect(workspaceOf(store).profile.basics.name).toBe(
          "Milica Stojanović",
        );
      });
    });

    test("count as one's own once something in them is changed", async () => {
      const { store, router } = await tryGraduate();
      act(() => {
        store.update((workspace) => ({
          ...workspace,
          profile: { ...workspace.profile, notes: "My own note" },
        }));
      });
      await act(() => router.navigate("/cvs"));

      await press("Try it out: Career changer");

      expect(
        screen.getByRole("checkbox", { name: "Download a backup first" }),
      ).toBeChecked();
    });
  });

  describe("with data of one's own", () => {
    const NAME = "Try it out: Career changer";

    test("say that they replace it, and ask first", async () => {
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

    test("save a backup of it on the way", async () => {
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
