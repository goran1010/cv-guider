import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { emptyWorkspace, readWorkspace } from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { SAMPLE_PHOTO } from "../../../../src/core/testing/samples.ts";
import {
  PhotoError,
  photoFromFile,
} from "../../../../src/components/ProfilePage/utils/photo.ts";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { renderApp } from "../../../utils/render.tsx";
import { memoryStorage } from "../../../../src/utils/memoryStorage.ts";
import { createWorkspaceStore } from "../../../../src/utils/workspaceStore.ts";

// jsdom has no canvas to resize on; the resize runs in a real browser
vi.mock(
  import("../../../../src/components/ProfilePage/utils/photo.ts"),
  async (importOriginal) => ({
    ...(await importOriginal()),
    photoFromFile: vi.fn(),
  }),
);

beforeEach(() => {
  vi.mocked(photoFromFile).mockReset();
});

function sectionNav() {
  return within(screen.getByRole("navigation", { name: "Parts of your info" }));
}

describe("ProfilePage", () => {
  test("opens on the basics", () => {
    const { router } = renderApp({ path: "/profile" });

    expect(router.state.location.pathname).toBe("/profile/basics");
    expect(
      screen.getByRole("heading", { level: 2, name: "Basics" }),
    ).toBeInTheDocument();
  });

  test("shows a not-found page for an unknown section", () => {
    renderApp({ path: "/profile/hobbies" });

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
  });

  test("opens at the entry its address names", () => {
    const workspace = fixtureWorkspace("self-taught-developer");
    const [first, second] = workspace.profile.work;
    if (!first || !second) throw new Error("Not in the fixture");
    renderApp({
      path: `/profile/work#${second.id}`,
      store: storeWith(workspace),
    });

    const within = (tag: "summary" | "details", role: string) =>
      screen
        .getByText(new RegExp(role), { selector: "summary span" })
        .closest(tag);
    expect(within("summary", second.role)).toHaveFocus();
    expect(within("details", second.role)).toHaveAttribute("open");
    expect(within("details", first.role)).not.toHaveAttribute("open");
  });

  test("names the CVs that have their own text for what was changed", async () => {
    const workspace = fixtureWorkspace("self-taught-developer");
    renderApp({ path: "/profile/projects", store: storeWith(workspace) });
    const cv = () =>
      screen.queryByRole("link", { name: "Frontend developer roles" });
    expect(cv()).not.toBeInTheDocument();

    const project = screen.getByText("Note Weaver").closest("details");
    if (!project) throw new Error("Not in the list");
    await userEvent.type(
      within(project).getByRole("textbox", {
        name: "Highlight 1",
        hidden: true,
      }),
      ", more every week",
    );

    expect(cv()).toHaveAttribute(
      "href",
      `/cvs/${workspace.drafts[0]?.id ?? ""}`,
    );
    expect(cv()?.closest("li")).toHaveTextContent("1 change");
  });

  test("says that a change is saved until the next section is opened", async () => {
    renderApp({ path: "/profile/basics" });
    const name = screen.getByRole("textbox", { name: /^Full name/ });
    await userEvent.click(name);
    await userEvent.tab();
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();

    await userEvent.type(name, "A");
    expect(screen.getByText("Saved")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: /^Projects/ }));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  test("says at once that nothing can be saved", () => {
    renderApp({
      path: "/profile/basics",
      store: createWorkspaceStore(memoryStorage(), { persistent: false }),
    });
    expect(screen.getByText("Not saved")).toBeInTheDocument();
  });

  test("leads on to the next section, and to a CV once there's something for one", async () => {
    renderApp({ path: "/profile/basics" });
    const toCv = () => screen.queryByRole("link", { name: /first CV$/ });
    expect(toCv()).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: "Next: Projects" }));
    expect(
      screen.getByRole("heading", { level: 2, name: "Projects" }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Add a project" }),
    );

    expect(toCv()).toHaveAttribute("href", "/cvs/new");
  });

  test("has no next section after the last", () => {
    renderApp({
      path: "/profile/notes",
      store: storeWith(fixtureWorkspace("graduate")),
    });

    expect(
      screen.queryByRole("link", { name: /^Next/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Go on with/ })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/cvs\/draft_/),
    );
  });

  test("counts items and issues per section", () => {
    renderApp({
      path: "/profile/basics",
      store: storeWith(fixtureWorkspace("self-taught-developer")),
    });

    expect(sectionNav().getByRole("link", { name: /^Work/ })).toHaveTextContent(
      "Work2",
    );
    expect(sectionNav().queryByText(/to fix/)).not.toBeInTheDocument();
  });

  test("shows no numbers while there's nothing to count", () => {
    renderApp({ path: "/profile/basics" });

    expect(
      screen.getByRole("navigation", { name: "Parts of your info" }),
    ).not.toHaveTextContent(/\d/);
  });

  test("marks a missing name only once the profile has something in it", async () => {
    renderApp({ path: "/profile/basics" });
    const basics = sectionNav().getByRole("link", { name: /^Basics/ });
    expect(basics).toHaveAccessibleName("Basics");

    await userEvent.type(screen.getByLabelText(/^Email/), "jordan@example.com");
    expect(within(basics).getByText("1 to fix")).toBeInTheDocument();
    expect(within(basics).getByText("!")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Full name"), "Jordan Ellis");
    expect(within(basics).queryByText(/to fix/)).not.toBeInTheDocument();
    expect(within(basics).getByText("filled in")).toBeInTheDocument();
  });

  test("ticks the notes once there are some", async () => {
    renderApp({ path: "/profile/notes" });
    const notes = sectionNav().getByRole("link", { name: /^Notes/ });
    expect(notes).toHaveAccessibleName("Notes");

    await userEvent.type(screen.getByRole("textbox"), "Open to remote work");
    expect(within(notes).getByText("filled in")).toBeInTheDocument();
  });

  test("edits the basics and links", async () => {
    const { store } = renderApp({ path: "/profile/basics" });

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

  test("adds, replaces and removes a photo", async () => {
    const { store } = renderApp({
      path: "/profile/basics",
      store: storeWith(fixtureWorkspace("graduate")),
    });
    const photo = () => workspaceOf(store).profile.basics.photo;
    const file = new File(["jpeg"], "me.jpg", { type: "image/jpeg" });
    vi.mocked(photoFromFile).mockResolvedValue(SAMPLE_PHOTO);

    expect(screen.getByRole("button", { name: "Add a photo" })).toBeEnabled();
    await userEvent.upload(screen.getByLabelText("Photo file"), file);

    expect(photoFromFile).toHaveBeenCalledWith(file);
    expect(photo()).toBe(SAMPLE_PHOTO);
    expect(screen.getByRole("img", { name: "Your photo" })).toHaveAttribute(
      "src",
      SAMPLE_PHOTO,
    );

    const other = `${SAMPLE_PHOTO.slice(0, -4)}AAA=`;
    vi.mocked(photoFromFile).mockResolvedValue(other);
    expect(
      screen.getByRole("button", { name: "Replace the photo" }),
    ).toBeEnabled();
    await userEvent.upload(screen.getByLabelText("Photo file"), file);
    expect(photo()).toBe(other);

    await userEvent.click(
      screen.getByRole("button", { name: "Remove the photo" }),
    );

    expect(workspaceOf(store).profile.basics).not.toHaveProperty("photo");
    expect(screen.queryByRole("img", { name: "Your photo" })).toBeNull();
  });

  test("says why a file was refused and keeps the photo there is", async () => {
    const workspace = fixtureWorkspace("graduate");
    workspace.profile.basics.photo = SAMPLE_PHOTO;
    const { store } = renderApp({
      path: "/profile/basics",
      store: storeWith(workspace),
    });
    vi.mocked(photoFromFile).mockRejectedValue(
      new PhotoError("That file is over 25 MB. Choose a smaller photo."),
    );

    await userEvent.upload(
      screen.getByLabelText("Photo file"),
      new File(["big"], "big.jpg", { type: "image/jpeg" }),
    );

    expect(
      within(screen.getByRole("group", { name: "Photo (optional)" })).getByRole(
        "status",
      ),
    ).toHaveTextContent("That file is over 25 MB. Choose a smaller photo.");
    expect(workspaceOf(store).profile.basics.photo).toBe(SAMPLE_PHOTO);
  });

  test("shows the issue of a restored photo that isn't a JPEG, without showing it", () => {
    const workspace = fixtureWorkspace("graduate");
    workspace.profile.basics.photo = "data:image/svg+xml;base64,PHN2Zy8+";
    renderApp({ path: "/profile/basics", store: storeWith(workspace) });

    expect(screen.getByText("Expected a JPEG photo")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Your photo" })).toBeNull();
  });

  test("adds a job, saving every field as it's typed", async () => {
    const { store } = renderApp({ path: "/profile/work" });

    await userEvent.click(screen.getByRole("button", { name: "Add a job" }));
    expect(screen.getByLabelText("Role")).toHaveFocus();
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

  test("removes a job from the profile and the CV that uses it", async () => {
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
    expect(
      screen.getByRole("dialog", {
        name: `Remove "${first.role}, ${first.organization}"?`,
      }),
    ).toHaveAccessibleDescription(/^It also goes from 1 CV that uses it\./);
    await userEvent.click(
      screen.getByRole("button", { name: "Yes, remove it" }),
    );

    const workspace = workspaceOf(store);
    expect(workspace.profile.work.map((job) => job.id)).not.toContain(first.id);
    expect(JSON.stringify(workspace.drafts)).not.toContain(first.id);
  });

  test("marks a project's kind and technologies", async () => {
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

  test.each([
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

  test("edits the notes", async () => {
    const { store } = renderApp({ path: "/profile/notes" });

    await userEvent.type(
      screen.getByLabelText("Notes (optional)"),
      "Remote only",
    );

    expect(workspaceOf(store).profile.notes).toBe("Remote only");
  });

  test("points out contact details in what goes to the AI, and takes them out", async () => {
    const workspace = fixtureWorkspace("graduate");
    workspace.profile.notes = "Reach me at sam@example.com.";
    const { store } = renderApp({
      path: "/profile/education",
      store: storeWith(workspace),
    });

    expect(screen.getByText(/^There are contact details/)).toHaveTextContent(
      "There are contact details in your descriptions and notes: sam@example.com. The AI doesn't need them.",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Take them out" }),
    );

    expect(workspaceOf(store).profile.notes).toBe("Reach me at [email].");
    expect(workspaceOf(store).profile.basics.email).toBe(
      workspace.profile.basics.email,
    );
    expect(screen.queryByText(/^There are contact details/)).toBeNull();
  });
});
