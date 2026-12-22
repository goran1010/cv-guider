import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { emptyWorkspace } from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { renderApp } from "../../../utils/render.tsx";

describe("CvsPage", () => {
  test("suggests filling in the profile first when it's empty", () => {
    renderApp({ path: "/cvs", store: storeWith(emptyWorkspace()) });

    expect(screen.getByRole("status")).toHaveTextContent(
      "There's nothing in your info to put on a CV yet.",
    );
    expect(screen.getByText("No CVs yet.")).toBeInTheDocument();
  });

  test("has one link to each CV, around its picture and its name", () => {
    const workspace = fixtureWorkspace("career-changer");
    renderApp({ path: "/cvs", store: storeWith(workspace) });

    for (const { id, name } of workspace.drafts) {
      const toTheCv = screen
        .getAllByRole("link", { hidden: true })
        .filter((link) => link.getAttribute("href") === `/cvs/${id}`);
      expect(toTheCv).toHaveLength(1);
      expect(toTheCv[0]).toHaveAccessibleName(name);
    }
  });

  test("duplicates a CV next to the original", async () => {
    const { store } = renderApp({
      path: "/cvs",
      store: storeWith(fixtureWorkspace("career-changer")),
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Duplicate QA automation roles" }),
    );

    expect(workspaceOf(store).drafts.map(({ name }) => name)).toEqual([
      "QA automation roles",
      "QA automation roles (copy)",
    ]);
  });

  test("deletes a CV after confirmation", async () => {
    const { store } = renderApp({
      path: "/cvs",
      store: storeWith(fixtureWorkspace("career-changer")),
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Delete QA automation roles" }),
    );
    expect(workspaceOf(store).drafts).toHaveLength(1);
    expect(
      screen.getByRole("dialog", { name: 'Delete "QA automation roles"?' }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Yes, delete it" }),
    );

    expect(workspaceOf(store).drafts).toEqual([]);
    expect(screen.getByText("No CVs yet.")).toBeInTheDocument();
  });
});
