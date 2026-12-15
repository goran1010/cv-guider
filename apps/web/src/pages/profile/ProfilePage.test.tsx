import { emptyWorkspace, readWorkspace } from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { storeWith, workspaceOf } from "../../test/render-with-store.tsx";
import { renderApp } from "../../test/render.tsx";

function sectionNav() {
  return within(screen.getByRole("navigation", { name: "Profile sections" }));
}

describe("ProfilePage", () => {
  it("opens on the basics", () => {
    const { router } = renderApp({ path: "/profile" });

    expect(router.state.location.pathname).toBe("/profile/basics");
    expect(
      screen.getByRole("heading", { level: 2, name: "Basics" }),
    ).toBeInTheDocument();
  });

  it("shows a not-found page for an unknown section", () => {
    renderApp({ path: "/profile/hobbies" });

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
  });

  it("counts items and issues per section", () => {
    renderApp({
      path: "/profile/basics",
      store: storeWith(fixtureWorkspace("self-taught-developer")),
    });

    expect(sectionNav().getByRole("link", { name: /^Work/ })).toHaveTextContent(
      "Work2",
    );
    expect(sectionNav().queryByText(/to fix/)).not.toBeInTheDocument();
  });

  it("edits the basics and links", async () => {
    const { store } = renderApp({ path: "/profile/basics" });
    expect(
      sectionNav().getByRole("link", { name: /^Basics/ }),
    ).toHaveTextContent("1 to fix");

    await userEvent.type(screen.getByLabelText("Full name"), "Jordan Ellis");
    await userEvent.click(screen.getByRole("button", { name: "Add a link" }));
    await userEvent.type(screen.getByLabelText("Label"), "GitHub");
    await userEvent.type(
      screen.getByLabelText("Address"),
      "https://github.com/jordan-ellis",
    );

    expect(workspaceOf(store).profile.basics).toEqual({
      name: "Jordan Ellis",
      links: [{ label: "GitHub", url: "https://github.com/jordan-ellis" }],
    });
    expect(sectionNav().queryByText(/to fix/)).not.toBeInTheDocument();
  });

  it("adds a job, saving every field as it's typed", async () => {
    const { store } = renderApp({ path: "/profile/work" });

    await userEvent.click(screen.getByRole("button", { name: "Add a job" }));
    await userEvent.type(screen.getByLabelText("Role"), "Support engineer");
    await userEvent.type(screen.getByLabelText("Organization"), "Acme");
    await userEvent.type(screen.getByLabelText("Start"), "2023-04");
    await userEvent.click(
      screen.getByRole("button", { name: "Add a highlight" }),
    );
    await userEvent.keyboard("Answered 40 tickets a day");

    const [job] = workspaceOf(store).profile.work;
    expect(job).toMatchObject({
      role: "Support engineer",
      organization: "Acme",
      startDate: "2023-04",
      highlights: ["Answered 40 tickets a day"],
    });
    expect(
      screen.getByText("Support engineer, Acme", { selector: "summary *" }),
    ).toBeInTheDocument();
    expect(readWorkspace(workspaceOf(store)).issues).toEqual([
      expect.objectContaining({ path: ["profile", "basics", "name"] }),
    ]);
  });

  it("removes a job from the profile and the CV that uses it", async () => {
    const { store } = renderApp({
      path: "/profile/work",
      store: storeWith(fixtureWorkspace("self-taught-developer")),
    });
    const [first] = workspaceOf(store).profile.work;
    if (!first) throw new Error("the fixture has jobs");

    await userEvent.click(
      screen.getByText(`${first.role}, ${first.organization}`),
    );
    const card = screen
      .getByText(`${first.role}, ${first.organization}`)
      .closest("details");
    if (!card) throw new Error("no card");
    await userEvent.click(within(card).getByRole("button", { name: "Remove" }));
    await userEvent.click(
      within(card).getByRole("button", {
        name: "Remove it here and from 1 CV",
      }),
    );

    const workspace = workspaceOf(store);
    expect(workspace.profile.work.map((job) => job.id)).not.toContain(first.id);
    expect(JSON.stringify(workspace.drafts)).not.toContain(first.id);
  });

  it("marks a project's kind and technologies", async () => {
    const { store } = renderApp({
      path: "/profile/projects",
      store: storeWith(emptyWorkspace()),
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Add a project" }),
    );
    await userEvent.selectOptions(screen.getByLabelText("Kind"), "Open source");
    await userEvent.type(
      screen.getByLabelText("Technologies (optional)"),
      "React, Vite{Enter}",
    );

    expect(workspaceOf(store).profile.projects[0]).toMatchObject({
      kind: "open-source",
      technologies: ["React", "Vite"],
    });
  });

  it.each([
    ["skills", "Add a skill group", [["Group", "Testing"]]],
    [
      "languages",
      "Add a language",
      [
        ["Language", "Serbian"],
        ["Level", "Native"],
      ],
    ],
    ["certificates", "Add a certificate", [["Name", "Testing Foundation"]]],
    ["awards", "Add an award", [["Title", "Best thesis"]]],
    [
      "volunteer",
      "Add volunteering",
      [
        ["Role", "Mentor"],
        ["Organization", "Code club"],
      ],
    ],
  ])("adds a complete %s item", async (section, addLabel, fields) => {
    const workspace = emptyWorkspace();
    workspace.profile.basics.name = "Sam Carter";
    const { store } = renderApp({
      path: `/profile/${section}`,
      store: storeWith(workspace),
    });

    await userEvent.click(screen.getByRole("button", { name: addLabel }));
    for (const [label, value] of fields) {
      await userEvent.type(screen.getByLabelText(label ?? ""), value ?? "");
    }

    expect(readWorkspace(workspaceOf(store)).issues).toEqual([]);
    expect(
      sectionNav().getByRole("link", { current: "page" }),
    ).toHaveTextContent("1");
  });

  it("edits the notes", async () => {
    const { store } = renderApp({ path: "/profile/notes" });

    await userEvent.type(
      screen.getByLabelText("Notes (optional)"),
      "Remote only",
    );

    expect(workspaceOf(store).profile.notes).toBe("Remote only");
  });
});
