import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  defaultPack,
  emptyWorkspace,
  isEmptyProfile,
  restoreDefaultPack,
  type Workspace,
} from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { downloadFile } from "../../../../src/utils/files.ts";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { renderApp } from "../../../utils/render.tsx";

vi.mock("../../../../src/utils/files.ts", async (original) => ({
  ...(await original<typeof import("../../../../src/utils/files.ts")>()),
  downloadFile: vi.fn(),
}));

afterEach(() => {
  vi.mocked(downloadFile).mockReset();
});

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

const withDefaults = () => restoreDefaultPack(fixtureWorkspace("graduate"));

async function deleteAll(
  path: string,
  name: string,
  workspace: Workspace = withDefaults(),
) {
  const { store } = renderApp({ path, store: storeWith(workspace) });
  await press(name);
  const note = screen.getByRole("dialog", { name: `${name}?` }).textContent;
  await press("Yes, delete all");
  return { before: workspace, after: workspaceOf(store), note };
}

const idsOf = (entries: { id: string }[]) => entries.map(({ id }) => id);

describe("deleting all of one kind", () => {
  test("empties the info and keeps the CVs and the advice", async () => {
    const { before, after } = await deleteAll(
      "/profile/work",
      "Delete all info",
    );

    expect(isEmptyProfile(after.profile)).toBe(true);
    expect(idsOf(after.drafts)).toEqual(idsOf(before.drafts));
    expect(after.guidelines).toEqual(before.guidelines);
  });

  test("deletes the CVs and nothing else", async () => {
    const { before, after, note } = await deleteAll("/cvs", "Delete all CVs");

    expect(note).toContain("That's 1 CV.");
    expect(after).toEqual({
      ...before,
      drafts: [],
      updatedAt: after.updatedAt,
    });
  });

  test("deletes every source and guideline", async () => {
    const { before, after } = await deleteAll("/guidance", "Delete all advice");

    expect(after.resources).toEqual([]);
    expect(after.guidelines).toEqual([]);
    expect(after.profile).toEqual(before.profile);
    expect(
      screen.getByRole("button", { name: "Restore the default guidelines" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Delete all/ }),
    ).not.toBeInTheDocument();
  });

  test("deletes the person's sources alone", async () => {
    const { before, after } = await deleteAll(
      "/guidance",
      "Delete all your sources",
    );

    expect(before.resources.some(({ origin }) => origin === "user")).toBe(true);
    expect(idsOf(after.resources)).toEqual(idsOf(defaultPack().resources));
    expect(
      after.guidelines.filter(({ resourceId }) => resourceId === undefined),
    ).toHaveLength(1);
  });

  test("deletes the person's own guidelines alone", async () => {
    const { before, after, note } = await deleteAll(
      "/guidance",
      "Delete all your own guidelines",
    );

    expect(note).toContain("That's 1 guideline.");
    expect(after.resources).toEqual(before.resources);
    expect(after.guidelines).toHaveLength(before.guidelines.length - 1);
  });

  test("deletes The Odin Project's advice alone, which needs no backup", async () => {
    const { before, after } = await deleteAll(
      "/guidance",
      "Delete all advice from The Odin Project",
    );

    expect(after.resources).toEqual(
      before.resources.filter(({ origin }) => origin === "user"),
    );
    expect(downloadFile).not.toHaveBeenCalled();
  });

  test("saves a backup first when the default advice was changed", async () => {
    const workspace = withDefaults();
    workspace.guidelines = workspace.guidelines.map((guideline) => ({
      ...guideline,
      enabled: false,
    }));

    await deleteAll(
      "/guidance",
      "Delete all advice from The Odin Project",
      workspace,
    );

    expect(downloadFile).toHaveBeenCalledOnce();
  });

  test("saves a backup of it as it was, and says when it's done", async () => {
    const { before } = await deleteAll("/cvs", "Delete all CVs");

    expect(downloadFile).toHaveBeenCalledOnce();
    const [, backup] = vi.mocked(downloadFile).mock.calls[0] ?? [];
    expect(JSON.parse(backup as string)).toEqual(before);
    expect(screen.getByText("Deleted all CVs.")).toHaveFocus();
  });

  test.each(["/profile", "/cvs", "/guidance"])(
    "isn't offered on %s when there's nothing",
    (path) => {
      renderApp({ path, store: storeWith(emptyWorkspace()) });

      expect(
        screen.queryByRole("button", { name: /^Delete all/ }),
      ).not.toBeInTheDocument();
    },
  );
});
