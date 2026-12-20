import { defaultPack, emptyWorkspace } from "@cv-guider/core";
import {
  itemAt,
  sampleAnalyzeResourceWire,
} from "@cv-guider/core/testing/samples.ts";
import { act, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiReply, press, READ, renderGuidance } from "../../test/guidance.tsx";
import { workspaceOf } from "../../test/render-with-store.tsx";

const API = "https://api.example.com";
const LINK = "https://blog.example/show-your-work";
const ARTICLE = {
  url: LINK,
  title: "Show your work",
  author: "Robin Vale",
  published: "2024-05-17",
  text: "Link the code of every project.",
};

// what the app's own server answers; the AI provider always answers the same
const server = vi.fn<(init: RequestInit) => Promise<Response>>();
const provider = vi.fn<(init: RequestInit) => Promise<Response>>();

const serverSays = (status: number, body: object) => {
  server.mockImplementation(() =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );
};

const linkField = () => screen.getByRole("textbox", { name: "Link" });
const articleForm = async () =>
  within(await screen.findByRole("form", { name: "Add an article" }));

async function enterLink(link: string, how = "Read the article") {
  await press("Add a link");
  await userEvent.type(linkField(), link);
  await press(how);
}

beforeEach(() => {
  server.mockReset();
  serverSays(200, ARTICLE);
  provider
    .mockReset()
    .mockImplementation(() =>
      Promise.resolve(aiReply(sampleAnalyzeResourceWire())),
    );
  vi.stubGlobal("fetch", (url: URL | string, init: RequestInit) =>
    (String(url).startsWith(API) ? server : provider)(init),
  );
  vi.stubEnv("VITE_API_URL", API);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("adding a link", () => {
  it("shows what's on the page before the AI reads it", async () => {
    const { store } = renderGuidance();

    await enterLink("blog.example/show-your-work");

    const form = await articleForm();
    expect(server).toHaveBeenCalledOnce();
    expect(server.mock.calls[0]?.[0].body).toBe(JSON.stringify({ url: LINK }));
    expect(provider).not.toHaveBeenCalled();
    expect(form.getByLabelText("Title")).toHaveFocus();
    expect(form.getByLabelText("Title")).toHaveValue(ARTICLE.title);
    expect(form.getByLabelText(/^Author/)).toHaveValue(ARTICLE.author);
    expect(form.getByLabelText(/^Published/)).toHaveValue(ARTICLE.published);
    expect(form.getByLabelText("Text")).toHaveValue(ARTICLE.text);
    expect(
      form.getByRole("link", { name: "Read it on blog.example" }),
    ).toHaveAttribute("href", LINK);
    expect(
      form.getByText("the title, author, date and text go to Groq", {
        exact: false,
      }),
    ).toBeVisible();

    await press(READ);

    await waitFor(() => {
      expect(workspaceOf(store).guidelines).toHaveLength(2);
    });
    const { text, ...rest } = ARTICLE;
    expect(workspaceOf(store).resources).toMatchObject([
      { ...rest, kind: "url", content: text, status: "analyzed" },
    ]);
    expect(screen.getByText("Robin Vale, May 17, 2024")).toBeVisible();
  });

  it("takes the corrections, and a date that's a date", async () => {
    const { store } = renderGuidance({ withKey: false });

    await enterLink(LINK);
    const form = await articleForm();
    await userEvent.clear(form.getByLabelText(/^Author/));
    const published = form.getByLabelText(/^Published/);
    await userEvent.clear(published);
    await userEvent.type(published, "May 2024{Enter}");
    expect(published).toHaveAccessibleDescription(
      /Write it like 2024, 2024-05 or 2024-05-17, or leave it empty./,
    );
    expect(workspaceOf(store).resources).toEqual([]);

    await userEvent.clear(published);
    await userEvent.type(published, "2024-05{Enter}");

    const saved = itemAt(workspaceOf(store).resources);
    expect(saved).toMatchObject({ published: "2024-05", status: "pending" });
    expect(saved).not.toHaveProperty("author");
  });

  it("can be changed later, but not where it's from", async () => {
    const { store } = renderGuidance({ withKey: false });
    await enterLink(LINK);
    await articleForm();
    await press(READ);

    await press("Change the text");
    const form = within(
      screen.getByRole("form", { name: `Change ${ARTICLE.title}` }),
    );
    const author = form.getByLabelText(/^Author/);
    expect(author).toHaveValue(ARTICLE.author);
    await userEvent.clear(author);
    await userEvent.type(author, "Kim Vale");
    await press("Save");

    expect(workspaceOf(store).resources).toMatchObject([
      { author: "Kim Vale", published: ARTICLE.published, url: LINK },
    ]);
  });

  it("asks for a link that is one", async () => {
    renderGuidance();

    await press("Add a link");
    expect(linkField()).toHaveFocus();
    await press("Read the article");
    expect(linkField()).toHaveAccessibleDescription(/Paste the link first./);

    await userEvent.type(linkField(), "show your work{Enter}");
    expect(linkField()).toHaveAccessibleDescription(
      /That isn't a web address. One looks like/,
    );
    expect(server).not.toHaveBeenCalled();
  });

  it("stops reading on Cancel", async () => {
    let signal: AbortSignal | null | undefined;
    server.mockImplementation((init) => {
      signal = init.signal;
      return new Promise((_, reject) => {
        signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    });
    renderGuidance();

    await enterLink(LINK);
    expect(screen.getByText("Reading the page...")).toBeVisible();
    await press("Read the article");
    expect(server).toHaveBeenCalledOnce();

    await press("Cancel");
    expect(signal?.aborted).toBe(true);
    expect(screen.getByRole("button", { name: "Add a link" })).toHaveFocus();
    await act(() => Promise.resolve());
    expect(screen.queryByRole("form")).toBeNull();
  });
});

describe("a link that's among the sources already", () => {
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

  it("leads to that source", async () => {
    renderGuidance({ workspace });

    await enterLink(`${known.url}?utm_source=newsletter`);
    expect(
      screen.getByText(`You have that one already: ${known.title}`),
    ).toBeVisible();
    expect(server).not.toHaveBeenCalled();
    expect(card()).not.toHaveAttribute("open");

    await press("Show it");
    expect(card()).toHaveAttribute("open");
    expect(card()?.querySelector("summary")).toHaveFocus();
    expect(screen.getByRole("button", { name: "Add a link" })).toBeVisible();
  });

  it("is noticed when a short link leads to it too", async () => {
    serverSays(200, { ...ARTICLE, url: known.url });
    renderGuidance({ workspace });

    await enterLink("https://short.example/x");

    expect(
      await screen.findByText(`You have that one already: ${known.title}`),
    ).toBeVisible();
  });
});

describe("pasting the text instead", () => {
  async function paste(text: string) {
    const form = await articleForm();
    await userEvent.type(form.getByLabelText("Title"), "Show your work");
    await userEvent.click(form.getByLabelText("Text"));
    await userEvent.paste(text);
    await press(READ);
  }

  it("is the way out when the page can't be read", async () => {
    serverSays(422, { error: { code: "site-refused" } });
    const { store } = renderGuidance();

    await enterLink(LINK);
    expect(
      await screen.findByText(/^That site doesn't let the app read its pages/),
    ).toBeVisible();
    expect(linkField()).toHaveValue(LINK);

    await press("Paste the text instead");
    await paste("Link the code.");

    await waitFor(() => {
      expect(workspaceOf(store).guidelines).toHaveLength(2);
    });
    expect(workspaceOf(store).resources).toMatchObject([
      { kind: "url", url: LINK, content: "Link the code.", status: "analyzed" },
    ]);
    expect(server).toHaveBeenCalledOnce();
  });

  it("is what there is without a server", async () => {
    vi.stubEnv("VITE_API_URL", "");
    const { store } = renderGuidance({ withKey: false });

    await press("Add a link");
    expect(linkField()).toHaveAccessibleDescription(
      /can't read web pages, so you paste the article's text/,
    );
    await userEvent.type(linkField(), `${LINK}{Enter}`);
    await paste("Link the code.");

    expect(workspaceOf(store).resources).toMatchObject([
      { kind: "url", url: LINK, content: "Link the code." },
    ]);
    expect(screen.getByText("blog.example")).toBeVisible();
    expect(server).not.toHaveBeenCalled();
  });

  it("stops the reading that was going on", async () => {
    server.mockImplementation(() => new Promise(() => undefined));
    renderGuidance();

    await enterLink(LINK);
    await press("Paste the text instead");

    expect(server.mock.calls[0]?.[0].signal?.aborted).toBe(true);
    const form = await articleForm();
    expect(form.getByLabelText("Text")).toHaveValue("");
    await press("Cancel");
    expect(screen.getByRole("button", { name: "Add a link" })).toHaveFocus();
  });
});
