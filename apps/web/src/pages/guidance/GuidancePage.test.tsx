import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import type { Workspace } from "@cv-guider/core";
import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/render.tsx";
import { memoryStorage } from "../../workspace/memory-storage.ts";
import { createWorkspaceStore } from "../../workspace/store.ts";

function renderGuidance(change?: (workspace: Workspace) => void) {
  const store = createWorkspaceStore(memoryStorage());
  const workspace = fixtureWorkspace("graduate");
  change?.(workspace);
  store.replace(workspace);
  return renderApp({ path: "/guidance", store });
}

function card(title: string): HTMLElement {
  const details = screen
    .getAllByText(title)
    .map((element) => element.closest("details"))
    .find((element) => element !== null);
  if (!details) throw new Error(`No card for ${title}`);
  return details;
}

describe("GuidancePage", () => {
  it("is in the main navigation", () => {
    renderApp({ path: "/guidance" });

    expect(
      screen.getByRole("link", { name: "Guidance", current: "page" }),
    ).toBeInTheDocument();
  });

  it("says so when there's no guidance", () => {
    renderApp({ path: "/guidance" });

    expect(screen.getByText(/No guidelines yet/)).toBeInTheDocument();
  });

  it("says how many guidelines are on, in all and per source", () => {
    renderGuidance();

    expect(screen.getByText("14 of 16 guidelines are on.")).toBeInTheDocument();
    expect(
      within(card("Getting Your Résumé Read")).getByText("4 of 5 on"),
    ).toBeInTheDocument();
  });

  it("shows where a source is from, what was taken and what was set aside", () => {
    renderGuidance();
    const spolsky = within(card("Getting Your Résumé Read"));

    expect(spolsky.getByText(/^Joel Spolsky, .*2004$/)).toBeInTheDocument();
    expect(
      spolsky.getByRole("link", { name: "Read it on joelonsoftware.com" }),
    ).toHaveAttribute(
      "href",
      "https://www.joelonsoftware.com/2004/01/26/getting-your-resume-read/",
    );
    expect(spolsky.getByText(/Write like a person/)).toBeInTheDocument();
    expect(spolsky.getByText("Cover letter tips")).toHaveTextContent(
      "About applying, not the CV",
    );
  });

  it("lists an article under the lesson that links it", () => {
    renderGuidance();

    const linked = screen.getByRole("list", {
      name: "Linked from Project: Building Your Resume",
    });
    expect(
      within(linked).getByText("Getting Your Résumé Read"),
    ).toBeInTheDocument();
  });

  it("names the user's own files and notes", () => {
    renderGuidance();

    expect(
      within(card("Careers office CV checklist")).getByText(
        "Your file cv-checklist.pdf",
      ),
    ).toBeInTheDocument();
    expect(
      within(card("My own rule")).getByText("Your note"),
    ).toBeInTheDocument();
  });

  it("shows a guideline with its category, quote and caveat", () => {
    renderGuidance();
    const guideline = screen
      .getByText("Use a professional email address")
      .closest("li");

    expect(guideline).toHaveTextContent("Other");
    expect(guideline).toHaveTextContent(
      '"anonymous email accounts and AOL accounts"',
    );
    expect(guideline).toHaveTextContent(
      "Off at first: it may not fit you. Dated: the AOL example is from 2004",
    );
  });

  it("turns a guideline on and off", async () => {
    renderGuidance();
    const checkbox = () =>
      screen.getByRole("checkbox", {
        name: "Use a professional email address",
        hidden: true,
      });
    expect(checkbox()).not.toBeChecked();

    await userEvent.click(checkbox());
    expect(checkbox()).toBeChecked();
    expect(screen.getByText("15 of 16 guidelines are on.")).toBeInTheDocument();

    await userEvent.click(checkbox());
    expect(screen.getByText("14 of 16 guidelines are on.")).toBeInTheDocument();
  });

  describe("editing a guideline", () => {
    async function edit(text: string) {
      await userEvent.click(
        screen.getByRole("button", { name: `Edit: ${text}`, hidden: true }),
      );
      return screen.getByRole("textbox", { name: "Guideline", hidden: true });
    }
    const press = (name: string) =>
      userEvent.click(screen.getByRole("button", { name, hidden: true }));

    it("saves the new text, and keeps where it came from", async () => {
      const { store } = renderGuidance();
      const before = store.getState();

      const field = await edit("Keep the CV to one page");
      await userEvent.clear(field);
      await userEvent.type(field, " Two pages are fine ");
      expect(store.getState()).toBe(before);
      await press("Save");

      expect(
        screen.getByText("Two pages are fine").closest("li"),
      ).toHaveTextContent("Remember: ONE PAGE.");
      expect(screen.queryByText("Keep the CV to one page")).toBeNull();
    });

    it("doesn't save blank or overlong text", async () => {
      renderGuidance();

      const field = await edit("Keep the CV to one page");
      await userEvent.clear(field);
      await press("Save");
      expect(field).toHaveAccessibleDescription(/Write the guideline first\./);

      await userEvent.click(field);
      await userEvent.paste("a".repeat(501));
      await press("Save");
      expect(field).toHaveAccessibleDescription(
        /at most 500 characters, and this has 501/,
      );
    });

    it("leaves the text alone on Cancel", async () => {
      renderGuidance();

      await userEvent.type(await edit("Keep the CV to one page"), " or ten");
      await press("Cancel");

      expect(screen.getByText("Keep the CV to one page")).toBeInTheDocument();
    });
  });

  it("lists guidelines without a source apart", () => {
    renderGuidance();

    const heading = screen.getByRole("heading", {
      name: "Your own guidelines",
    });
    const own = heading.closest("section");
    expect(own).toHaveTextContent(
      "Leave out hobbies unless they relate to the job",
    );
  });

  it("never links to an address that isn't a web page", () => {
    renderGuidance(({ resources }) => {
      const [lesson] = resources;
      if (lesson?.kind === "url") lesson.url = "javascript:alert(1)";
    });

    expect(
      within(card("Project: Building Your Resume")).queryByRole("link"),
    ).not.toBeInTheDocument();
  });
});
