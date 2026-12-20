import {
  newDraft,
  withCvsInStep,
  withEntryTexts,
  type CvDraft,
} from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { act, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { storeWith, workspaceOf } from "../../test/render-with-store.tsx";
import { renderApp } from "../../test/render.tsx";

const NEW_TEXT = "Used by 900 students";

// a CV with its first project reworded, and the profile changed after that
function openCv(path = "/cvs/") {
  const workspace = fixtureWorkspace("graduate");
  const fresh = newDraft(workspace.profile, { name: "Graduate roles" });
  const [project] = workspace.profile.projects;
  if (!project) throw new Error("Not in the fixture");
  const draft: CvDraft = {
    ...fresh,
    sections: fresh.sections.map((section) =>
      withEntryTexts(section, (entry) =>
        entry.id === project.id ? { ...entry, lines: ["My words"] } : entry,
      ),
    ),
  };
  const before = withCvsInStep({ ...workspace, drafts: [draft] });
  const store = storeWith(before);
  act(() => {
    store.update((current) => ({
      ...current,
      profile: {
        ...current.profile,
        projects: current.profile.projects.map((item) =>
          item.id === project.id ? { ...item, highlights: [NEW_TEXT] } : item,
        ),
        languages: [
          ...current.profile.languages,
          { id: "lang_new00001", language: "Spanish", level: "B2" },
        ],
      },
    }));
  });
  renderApp({ path: path === "/cvs/" ? `/cvs/${draft.id}` : path, store });
  return {
    project,
    saved: () => JSON.stringify(workspaceOf(store).drafts[0]?.sections),
  };
}

const box = () => screen.getByRole("group", { name: "New in your profile" });
const press = (name: string) =>
  userEvent.click(within(box()).getByRole("button", { name }));

describe("ProfileChanges", () => {
  it("isn't there for a CV that's up to date", () => {
    const workspace = fixtureWorkspace("graduate");
    renderApp({
      path: `/cvs/${workspace.drafts[0]?.id ?? ""}`,
      store: storeWith(workspace),
    });

    expect(
      screen.queryByRole("group", { name: "New in your profile" }),
    ).not.toBeInTheDocument();
  });

  it("shows a changed text beside the CV's own, and changes nothing yet", () => {
    const { project, saved } = openCv();

    const lines = (name: string) =>
      within(within(box()).getByRole("list", { name }))
        .getAllByRole("listitem")
        .map(({ textContent }) => textContent);
    expect(lines("On this CV")).toEqual(["My words"]);
    expect(lines("In your profile")).toContain(NEW_TEXT);
    expect(box()).toHaveTextContent(project.highlights[0] ?? "-");
    expect(saved()).toContain("My words");
    expect(saved()).not.toContain("lang_new00001");
  });

  it("takes over what's chosen, one by one", async () => {
    const { project, saved } = openCv();

    await press("Add to this CV: Spanish");
    expect(saved()).toContain("lang_new00001");
    expect(box()).toHaveFocus();
    await press(`Use the profile's text: ${project.name}`);

    expect(saved()).toContain(NEW_TEXT);
    expect(saved()).not.toContain("My words");
    expect(box()).toHaveTextContent("That's everything");
  });

  it("can leave the whole CV as it is", async () => {
    const { saved } = openCv();

    await press("Leave this CV as it is");

    expect(saved()).toContain("My words");
    expect(saved()).not.toContain("lang_new00001");
    expect(within(box()).queryByRole("button")).not.toBeInTheDocument();
  });

  it("is announced in the list of CVs", () => {
    openCv("/cvs");

    expect(
      screen.getByText("2 changes in your profile to decide on"),
    ).toBeVisible();
  });
});
