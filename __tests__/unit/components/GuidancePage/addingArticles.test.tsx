import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { defaultPack, emptyWorkspace } from "../../../../src/core/index.ts";
import {
  itemAt,
  sampleAnalyzeResourceWire,
} from "../../../../src/core/testing/samples.ts";
import {
  aiReply,
  press,
  READ,
  renderGuidance,
} from "../../../utils/guidance.tsx";
import { workspaceOf } from "../../../utils/renderWithStore.tsx";

const LINK = "https://blog.example/show-your-work";

const provider = vi.fn<() => Promise<Response>>();

const linkField = () => screen.getByRole("textbox", { name: "Link" });
const articleForm = () =>
  within(screen.getByRole("form", { name: "Add an article" }));

async function enterLink(link: string) {
  await press("Add an article");
  await userEvent.type(linkField(), link);
  await press("Go on");
}

async function pasteArticle({ published = "" } = {}) {
  const form = articleForm();
  await userEvent.type(form.getByLabelText("Title"), "Show your work");
  await userEvent.type(form.getByLabelText(/^Author/), "Robin Vale");
  if (published !== "") {
    await userEvent.type(form.getByLabelText(/^Published/), published);
  }
  await userEvent.click(form.getByLabelText("Text"));
  await userEvent.paste("Link the code of every project.");
}

beforeEach(() => {
  provider
    .mockReset()
    .mockImplementation(() =>
      Promise.resolve(aiReply(sampleAnalyzeResourceWire())),
    );
  vi.stubGlobal("fetch", provider);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("adding an article", () => {
  test("keeps where it's from, and the AI reads the pasted text", async () => {
    const { store } = renderGuidance();

    await enterLink("blog.example/show-your-work");

    const form = articleForm();
    expect(form.getByLabelText("Title")).toHaveFocus();
    expect(
      form.getByRole("link", { name: "Read it on blog.example" }),
    ).toHaveAttribute("href", LINK);
    expect(
      form.getByText("the title, author, date and text go to Groq", {
        exact: false,
      }),
    ).toBeVisible();
    await pasteArticle({ published: "2024-05-17" });
    expect(provider).not.toHaveBeenCalled();

    await press(READ);

    await waitFor(() => {
      expect(workspaceOf(store).guidelines).toHaveLength(2);
    });
    expect(workspaceOf(store).resources).toMatchObject([
      {
        kind: "url",
        url: LINK,
        title: "Show your work",
        author: "Robin Vale",
        published: "2024-05-17",
        content: "Link the code of every project.",
        status: "analyzed",
      },
    ]);
    expect(screen.getByText("Robin Vale, May 17, 2024")).toBeVisible();
  });

  test("takes a date that's a date, and does without an author", async () => {
    const { store } = renderGuidance({ withKey: false });

    await enterLink(LINK);
    await pasteArticle({ published: "May 2024{Enter}" });
    await press(READ);
    const published = articleForm().getByLabelText(/^Published/);
    expect(published).toHaveAccessibleDescription(
      /Write it like 2024, 2024-05 or 2024-05-17, or leave it empty./,
    );
    expect(workspaceOf(store).resources).toEqual([]);

    await userEvent.clear(articleForm().getByLabelText(/^Author/));
    await userEvent.clear(published);
    await userEvent.type(published, "2024-05{Enter}");

    const saved = itemAt(workspaceOf(store).resources);
    expect(saved).toMatchObject({ published: "2024-05", status: "pending" });
    expect(saved).not.toHaveProperty("author");
  });

  test("can be changed later, but not where it's from", async () => {
    const { store } = renderGuidance({ withKey: false });
    await enterLink(LINK);
    await pasteArticle({ published: "2024-05-17" });
    await press(READ);

    await press("Change the text");
    const form = within(
      screen.getByRole("form", { name: "Change Show your work" }),
    );
    const author = form.getByLabelText(/^Author/);
    expect(author).toHaveValue("Robin Vale");
    await userEvent.clear(author);
    await userEvent.type(author, "Kim Vale");
    await press("Save");

    expect(workspaceOf(store).resources).toMatchObject([
      { author: "Kim Vale", published: "2024-05-17", url: LINK },
    ]);
  });

  test("asks for a link that is one", async () => {
    renderGuidance();

    await press("Add an article");
    expect(linkField()).toHaveFocus();
    expect(linkField()).toHaveAccessibleDescription(
      /doesn't open web pages, so you paste the text/,
    );
    await press("Go on");
    expect(linkField()).toHaveAccessibleDescription(/Paste the link first./);

    await userEvent.type(linkField(), "show your work{Enter}");
    expect(linkField()).toHaveAccessibleDescription(
      /That isn't a web address. One looks like/,
    );
  });

  test("goes back to its button on Cancel, from either step", async () => {
    renderGuidance();
    const button = () => screen.getByRole("button", { name: "Add an article" });

    await press("Add an article");
    await press("Cancel");
    expect(button()).toHaveFocus();

    await enterLink(LINK);
    await press("Cancel");
    expect(button()).toHaveFocus();
    expect(screen.queryByRole("form")).toBeNull();
  });
});

describe("an article that's among the sources already", () => {
  const pack = defaultPack();
  const workspace = { ...emptyWorkspace(), ...pack };
  const known = itemAt(
    pack.resources.flatMap((resource) =>
      resource.kind === "url" && resource.linkedFrom !== undefined
        ? [resource]
        : [],
    ),
  );
  const card = () => screen.getByText(known.title).closest("details");

  test("leads to that source", async () => {
    renderGuidance({ workspace });

    await enterLink(`${known.url}?utm_source=newsletter`);
    expect(
      screen.getByText(`You have that one already: ${known.title}`),
    ).toBeVisible();
    expect(card()).not.toHaveAttribute("open");

    await press("Show it");
    expect(card()).toHaveAttribute("open");
    expect(card()?.querySelector("summary")).toHaveFocus();
    expect(
      screen.getByRole("button", { name: "Add an article" }),
    ).toBeVisible();
  });

  test("doesn't stand in the way of another one", async () => {
    renderGuidance({ workspace });

    await enterLink(known.url);
    await userEvent.clear(linkField());
    await userEvent.type(linkField(), `${LINK}{Enter}`);

    expect(
      articleForm().getByRole("link", { name: "Read it on blog.example" }),
    ).toBeVisible();
  });
});
