import { emptyWorkspace } from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { storeWith, workspaceOf } from "../test/render-with-store.tsx";
import { renderApp } from "../test/render.tsx";

describe("CvsPage", () => {
  it("suggests filling in the profile first when it's empty", () => {
    renderApp({ path: "/cvs", store: storeWith(emptyWorkspace()) });

    expect(screen.getByRole("status")).toHaveTextContent(
      "There's nothing in your profile to put on a CV yet.",
    );
    expect(screen.getByText("No CVs yet.")).toBeInTheDocument();
  });

  it("duplicates a CV next to the original", async () => {
    const { store } = renderApp({
      path: "/cvs",
      store: storeWith(fixtureWorkspace("career-changer")),
    });

    await userEvent.click(screen.getByRole("button", { name: "Duplicate" }));

    expect(workspaceOf(store).drafts.map(({ name }) => name)).toEqual([
      "QA automation roles",
      "QA automation roles (copy)",
    ]);
  });

  it("deletes a CV after confirmation", async () => {
    const { store } = renderApp({
      path: "/cvs",
      store: storeWith(fixtureWorkspace("career-changer")),
    });

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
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
