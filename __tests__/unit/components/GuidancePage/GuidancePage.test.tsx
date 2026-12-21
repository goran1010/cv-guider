import { act, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import {
  defaultPack,
  readWorkspace,
  shouldOfferDefaultPack,
  type Workspace,
} from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { renderGuidance as renderWithKey } from "../../../utils/guidance.tsx";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { renderApp } from "../../../utils/render.tsx";
import { memoryStorage } from "../../../../src/utils/memoryStorage.ts";
import { createWorkspaceStore } from "../../../../src/utils/workspaceStore.ts";

const RESTORE = "Restore the default guidelines";

function renderGuidance(change?: (workspace: Workspace) => void) {
  const store = createWorkspaceStore(memoryStorage());
  const workspace = fixtureWorkspace("graduate");
  change?.(workspace);
  store.replace(workspace);
  return renderApp({ path: "/guidance", store });
}

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name, hidden: true }));

function card(title: string): HTMLElement {
  const details = screen
    .getAllByText(title)
    .map((element) => element.closest("details"))
    .find((element) => element !== null);
  if (!details) throw new Error(`No card for ${title}`);
  return details;
}

describe("GuidancePage", () => {
  test("is in the main navigation", () => {
    renderApp({ path: "/guidance" });

    expect(
      screen.getByRole("link", { name: "Advice", current: "page" }),
    ).toBeInTheDocument();
  });

  test("starts with the default guidelines, and says whose they are", () => {
    renderApp({ path: "/guidance" });
    const count = String(defaultPack().guidelines.length);

    expect(
      screen.getByText(`${count} of ${count} guidelines are on.`),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "CC BY-NC-SA 4.0" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: RESTORE }),
    ).not.toBeInTheDocument();
  });

  describe("with more guidelines than Groq's free plan takes", () => {
    const workspace = fixtureWorkspace("graduate");
    const [guideline] = workspace.guidelines;
    if (!guideline) throw new Error("No guidelines");
    const many = Array.from({ length: 120 }, (_, index) => ({
      ...guideline,
      id: `gl_mm${String(index).padStart(6, "0")}`,
      enabled: true,
    }));
    const warning = () => screen.queryByText(/more than Groq's free plan/);

    test("says so, until enough of them are off", () => {
      const { store } = renderWithKey({
        workspace: { ...workspace, guidelines: many },
      });
      expect(warning()).toBeInTheDocument();

      act(() => {
        store.update((current) => ({
          ...current,
          guidelines: current.guidelines.map((one, index) => ({
            ...one,
            enabled: index < 20,
          })),
        }));
      });
      expect(warning()).not.toBeInTheDocument();
    });

    test("says nothing without a key", () => {
      renderWithKey({
        withKey: false,
        workspace: { ...workspace, guidelines: many },
      });

      expect(warning()).not.toBeInTheDocument();
    });
  });

  describe("in a workspace from before the default guidelines", () => {
    const offer = { name: "Add the default guidelines?" };

    test("offers them, and adds them next to what's there", async () => {
      const { store } = renderApp({ path: "/guidance", store: storeWith() });
      expect(screen.getByText(/^No guidelines, so/)).toBeInTheDocument();

      await press("Add them");

      expect(screen.queryByRole("heading", offer)).toBeNull();
      expect(workspaceOf(store)).toMatchObject(defaultPack());
    });

    test("doesn't ask again after a no, and can still add them", async () => {
      const { store } = renderApp({ path: "/guidance", store: storeWith() });

      await press("No thanks");
      expect(screen.queryByRole("heading", offer)).toBeNull();
      expect(workspaceOf(store).guidelines).toEqual([]);
      expect(shouldOfferDefaultPack(workspaceOf(store))).toBe(false);

      await press(RESTORE);
      await press("Yes, restore them");
      expect(workspaceOf(store)).toMatchObject(defaultPack());
    });
  });

  test("restores the default guidelines after saying what changes", async () => {
    const { store } = renderApp({ path: "/guidance" });
    await press("Delete: Keep the CV to one page");
    await press("Yes, delete it");

    await press(RESTORE);
    expect(
      screen.getByText(
        "This brings back 1 guideline. Your own guidelines stay as they are.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Keep the CV to one page")).toBeNull();
    await press("Yes, restore them");

    expect(screen.getByText("Keep the CV to one page")).toBeInTheDocument();
    expect(workspaceOf(store)).toMatchObject(defaultPack());
    expect(screen.queryByRole("button", { name: RESTORE })).toBeNull();
  });

  test("says how many guidelines are on, in all and per source", () => {
    renderGuidance();

    expect(screen.getByText("15 of 16 guidelines are on.")).toBeInTheDocument();
    expect(
      within(card("Careers office CV checklist")).getByText("3 of 4 on"),
    ).toBeInTheDocument();
  });

  test("shows where a source is from, what was taken and what was set aside", () => {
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
    expect(
      spolsky.getByText(/^How to write cover letters and emails/),
    ).toHaveTextContent("About applying, not about the CV");
  });

  test("keeps what the person added apart from what comes with the app", () => {
    renderGuidance();
    const group = (name: string) =>
      within(screen.getByRole("region", { name }));

    expect(
      group("Your sources").getByText("Careers office CV checklist"),
    ).toBeInTheDocument();
    const defaults = group("From The Odin Project");
    expect(
      defaults.getByText("Project: Building Your Resume"),
    ).toBeInTheDocument();
    expect(
      defaults.queryByText("Careers office CV checklist"),
    ).not.toBeInTheDocument();
  });

  test("lists an article under the lesson that links it", () => {
    renderGuidance();

    const linked = screen.getByRole("list", {
      name: "Linked from Project: Building Your Resume",
    });
    expect(
      within(linked).getByText("Getting Your Résumé Read"),
    ).toBeInTheDocument();
  });

  test("names the user's own files and notes", () => {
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

  test("shows a guideline with its category, quote and caveat", () => {
    renderGuidance();
    const guideline = screen
      .getByText("Leave out a photo, date of birth and marital status")
      .closest("li");

    expect(guideline).toHaveTextContent("Country or market");
    expect(guideline).toHaveTextContent(
      '"Leave out your photo, date of birth and marital status."',
    );
    expect(guideline).toHaveTextContent(
      "Does it fit you? Market-specific: a photo",
    );
  });

  test("turns a guideline on and off", async () => {
    renderGuidance();
    const checkbox = () =>
      screen.getByRole("checkbox", {
        name: "Leave out a photo, date of birth and marital status",
        hidden: true,
      });
    expect(checkbox()).not.toBeChecked();

    await userEvent.click(checkbox());
    expect(checkbox()).toBeChecked();
    expect(screen.getByText("16 of 16 guidelines are on.")).toBeInTheDocument();

    await userEvent.click(checkbox());
    expect(screen.getByText("15 of 16 guidelines are on.")).toBeInTheDocument();
  });

  describe("editing a guideline", () => {
    async function edit(text: string) {
      await userEvent.click(
        screen.getByRole("button", { name: `Edit: ${text}`, hidden: true }),
      );
      return screen.getByRole("textbox", { name: "Guideline", hidden: true });
    }
    test("saves the new text, and keeps where it came from", async () => {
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

    test("doesn't save blank or overlong text", async () => {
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

    test("leaves the text alone on Cancel", async () => {
      renderGuidance();

      await userEvent.type(await edit("Keep the CV to one page"), " or ten");
      await press("Cancel");

      expect(screen.getByText("Keep the CV to one page")).toBeInTheDocument();
    });
  });

  test("says when recommendations go with it", async () => {
    renderGuidance((workspace) => {
      workspace.profile = fixtureWorkspace("self-taught-developer").profile;
      workspace.drafts = fixtureWorkspace("self-taught-developer").drafts;
    });

    await press("Delete: Keep the CV to one page");
    expect(
      screen.queryByText(/recommendations? for your CVs/),
    ).not.toBeInTheDocument();
    await press("Cancel");
    await press(
      "Delete: Write like a person with a story of your own, not a list of jobs and technologies",
    );

    expect(
      screen.getByText("1 recommendation for your CVs goes with it."),
    ).toBeInTheDocument();
  });

  test("deletes a guideline after asking", async () => {
    renderGuidance();

    await press("Delete: Keep the CV to one page");
    expect(
      screen.getByRole("dialog", { name: "Delete this guideline?" }),
    ).toHaveAccessibleDescription('"Keep the CV to one page"');
    await press("Yes, delete it");

    expect(screen.queryByText("Keep the CV to one page")).toBeNull();
    expect(screen.getByText("14 of 15 guidelines are on.")).toBeInTheDocument();
  });

  describe("deleting a source", () => {
    test("takes its guidelines", async () => {
      renderGuidance();

      await press("Delete source: Careers office CV checklist");
      await press("Yes, delete it");

      expect(screen.queryByText("Careers office CV checklist")).toBeNull();
      expect(
        screen.getByText("12 of 12 guidelines are on."),
      ).toBeInTheDocument();
    });

    test("can take the article it links too", async () => {
      renderGuidance();

      await press("Delete source: Project: Building Your Resume");
      await userEvent.click(
        screen.getByRole("checkbox", {
          name: "Also delete the article it links",
        }),
      );
      await press("Yes, delete it");

      expect(screen.queryByText("Getting Your Résumé Read")).toBeNull();
      expect(screen.getByText("5 of 6 guidelines are on.")).toBeInTheDocument();
    });

    test("keeps the article it links unless told otherwise", async () => {
      renderGuidance();

      await press("Delete source: Project: Building Your Resume");
      await press("Yes, delete it");

      expect(screen.getByText("Getting Your Résumé Read")).toBeInTheDocument();
      expect(screen.queryByText(/^Linked from/)).toBeNull();
    });
  });

  describe("adding a note", () => {
    const NOTE = "Always link your projects.\nNever use stars for skills.";

    async function fillIn(title: string, text: string) {
      await press("Add a note");
      const form = within(screen.getByRole("form", { name: "Add a note" }));
      if (title !== "") {
        await userEvent.type(form.getByLabelText("Title"), title);
      }
      await userEvent.click(form.getByLabelText("Text"));
      if (text !== "") await userEvent.paste(text);
      return form;
    }

    test("uses it word for word, with no AI key", async () => {
      const { store } = renderApp({ path: "/guidance", store: storeWith() });

      await fillIn(" My mentor ", ` ${NOTE} `);
      await press("Use it word for word");

      const { resources, guidelines } = workspaceOf(store);
      expect(resources).toMatchObject([
        { kind: "note", origin: "user", title: "My mentor", content: NOTE },
      ]);
      expect(guidelines).toMatchObject([
        { origin: "user", resourceId: resources[0]?.id, text: NOTE },
      ]);
      expect(
        readWorkspace(workspaceOf(store)).issues.filter(
          ({ path }) => path[0] !== "profile",
        ),
      ).toEqual([]);

      expect(card("My mentor")).toHaveAttribute("open");
      expect(card("My mentor")).toContainElement(
        document.activeElement as HTMLElement,
      );
      const note = within(card("My mentor"));
      expect(note.getByRole("checkbox")).toBeChecked();
      expect(note.queryByRole("button", { name: /^Edit/ })).toBeNull();
      expect(screen.queryByRole("form")).toBeNull();
    });

    test("asks for what's missing", async () => {
      const { store } = renderApp({ path: "/guidance", store: storeWith() });

      const form = await fillIn("", "");
      await press("Use it word for word");

      expect(form.getByLabelText("Title")).toHaveAccessibleDescription(
        /Give it a title first\./,
      );
      expect(form.getByLabelText("Text")).toHaveAccessibleDescription(
        /Write or paste the text first\./,
      );
      expect(workspaceOf(store).resources).toEqual([]);
    });

    test("says when it's too long to use word for word", async () => {
      renderApp({ path: "/guidance", store: storeWith() });

      const form = await fillIn("Article", "a".repeat(2_001));
      await press("Use it word for word");

      expect(form.getByLabelText("Text")).toHaveAccessibleDescription(
        /at most 2,000 characters, and this has 2,001/,
      );
    });

    test("adds nothing on Cancel", async () => {
      const { store } = renderApp({ path: "/guidance", store: storeWith() });

      await fillIn("My mentor", NOTE);
      await press("Cancel");

      expect(workspaceOf(store).resources).toEqual([]);
      expect(
        screen.getByRole("button", { name: "Add a note" }),
      ).toBeInTheDocument();
    });
  });

  describe("your own guidelines", () => {
    const own = () => {
      const section = screen
        .getByRole("heading", { name: "Your own guidelines" })
        .closest("section");
      if (!section) throw new Error("No section for your own guidelines");
      return within(section);
    };

    test("lists them apart from the sources", () => {
      renderGuidance();

      expect(
        own()
          .getAllByRole("checkbox")
          .map((checkbox) => checkbox.closest("li")?.textContent),
      ).toEqual([
        expect.stringContaining(
          "Leave out hobbies unless they relate to the job",
        ),
      ]);
    });

    test("adds one, turned on", async () => {
      const { store } = renderApp({ path: "/guidance", store: storeWith() });

      await press("Write your own");
      await userEvent.type(
        own().getByRole("textbox", { name: "Guideline" }),
        "Never mention the bakery",
      );
      await userEvent.selectOptions(
        own().getByRole("combobox", { name: "What it's about" }),
        "Wording",
      );
      await press("Save");

      expect(
        own().getByRole("checkbox", { name: "Never mention the bakery" }),
      ).toBeChecked();
      expect(own().getByText("Wording")).toBeInTheDocument();
      expect(screen.getByText("1 of 1 guidelines are on.")).toBeInTheDocument();
      const state = store.getState();
      expect(
        state.status === "ready" && readWorkspace(state.workspace).readable,
      ).toBe(true);
    });

    test("edits and deletes one", async () => {
      renderGuidance();

      await press("Edit: Leave out hobbies unless they relate to the job");
      await userEvent.selectOptions(
        own().getByRole("combobox", { name: "What it's about" }),
        "Structure",
      );
      await press("Save");
      expect(own().getByText("Structure")).toBeInTheDocument();

      await press("Delete: Leave out hobbies unless they relate to the job");
      await press("Yes, delete it");
      expect(own().queryByRole("checkbox")).toBeNull();
    });
  });

  test("leaves the category of a source's guideline alone", async () => {
    renderGuidance();

    await press("Edit: Keep the CV to one page");

    expect(screen.queryByRole("combobox", { hidden: true })).toBeNull();
  });

  test("never links to an address that isn't a web page", () => {
    renderGuidance(({ resources }) => {
      const [lesson] = resources;
      if (lesson?.kind === "url") lesson.url = "javascript:alert(1)";
    });

    expect(
      within(card("Project: Building Your Resume")).queryByRole("link"),
    ).not.toBeInTheDocument();
  });
});
