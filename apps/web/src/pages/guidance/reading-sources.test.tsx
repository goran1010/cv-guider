import { PROVIDERS } from "@cv-guider/core";
import { sampleAnalyzeResourceWire } from "@cv-guider/core/testing/samples.ts";
import { act, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storeWith, workspaceOf } from "../../test/render-with-store.tsx";
import { memoryAiSettingsStore, renderApp } from "../../test/render.tsx";

const fetchMock = vi.fn<typeof fetch>();
const TEXT = "Be brief, and come across as a human being.";
const READ = "See what the AI takes from it";

const replyWith = (content: object) =>
  new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(content) } }],
    }),
  );

// a reply that comes when it's told to, unless the request is cancelled first
function heldReply() {
  let release: (() => void) | undefined;
  fetchMock.mockImplementationOnce(
    (_, init) =>
      new Promise((resolve, reject) => {
        release = () => {
          resolve(replyWith(sampleAnalyzeResourceWire()));
        };
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
  );
  return () =>
    act(() => {
      release?.();
      return Promise.resolve();
    });
}

function renderGuidance({
  withKey = true,
  model = PROVIDERS.groq.defaultModel,
} = {}) {
  const aiSettingsStore = memoryAiSettingsStore();
  if (withKey) {
    aiSettingsStore.save({
      provider: "groq",
      apiKey: "gsk_test1234",
      model,
      remember: false,
    });
  }
  return renderApp({ path: "/guidance", store: storeWith(), aiSettingsStore });
}

const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }));

async function addNote(title: string, how = READ) {
  await press("Add a note");
  const form = within(screen.getByRole("form", { name: "Add a note" }));
  await userEvent.type(form.getByLabelText("Title"), title);
  await userEvent.type(form.getByLabelText("Text"), TEXT);
  await userEvent.click(form.getByRole("button", { name: how }));
}

function card(title: string) {
  const details = screen.getByText(title).closest("details");
  if (!details) throw new Error(`No card for ${title}`);
  return within(details);
}

beforeEach(() => {
  fetchMock
    .mockReset()
    .mockImplementation(() =>
      Promise.resolve(replyWith(sampleAnalyzeResourceWire())),
    );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("reading a note with AI", () => {
  it("says where the text goes before it's sent", async () => {
    renderGuidance();

    await press("Add a note");

    expect(screen.getByRole("form", { name: "Add a note" })).toHaveTextContent(
      "the text goes to Groq, so leave out anything private",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves the note first, then puts what the AI took on its card", async () => {
    const release = heldReply();
    const { store } = renderGuidance();

    await addNote("My mentor");
    expect(workspaceOf(store).resources).toMatchObject([
      { title: "My mentor", content: TEXT, status: "pending" },
    ]);
    expect(card("My mentor").getByText("Reading it...")).toBeInTheDocument();
    expect(card("My mentor").getByRole("status")).toHaveTextContent(
      "Waiting for Groq",
    );

    await release();
    expect(
      card("My mentor").getByRole("checkbox", {
        name: "Write in a human voice instead of listing jobs and technologies",
      }),
    ).toBeChecked();
    expect(card("My mentor").getByText("2 of 2 on")).toBeInTheDocument();
    expect(workspaceOf(store).resources).toMatchObject([
      { status: "analyzed" },
    ]);
    expect(
      screen.getByText("The AI took 2 guidelines from My mentor."),
    ).toHaveAttribute("role", "status");
  });

  describe("what it took", () => {
    it("comes with the quotes, what was set aside and the text", async () => {
      renderGuidance();

      await addNote("My mentor");

      const mentor = card("My mentor");
      expect(
        await mentor.findByRole("heading", {
          name: "What the AI took from it",
        }),
      ).toBeInTheDocument();
      expect(
        mentor.getByText('"come across as a human being"'),
      ).toBeInTheDocument();
      expect(mentor.getByText("Cover letter tips")).toBeInTheDocument();
      expect(mentor.getByText(TEXT)).toBeInTheDocument();
    });

    it("leaves advice that may be out of date off, and says why", async () => {
      const wire = sampleAnalyzeResourceWire();
      for (const guideline of wire.guidelines.slice(1)) {
        guideline.caveat = "From 2014: most employers now take a PDF";
        guideline.mayBeOutOfDate = true;
      }
      fetchMock.mockImplementation(() => Promise.resolve(replyWith(wire)));
      renderGuidance();

      await addNote("My mentor");

      const mentor = card("My mentor");
      expect(await mentor.findByText("1 of 2 on")).toBeInTheDocument();
      expect(mentor.getByText(/^One of them is off/)).toBeInTheDocument();
      expect(mentor.getByText(/From 2014/)).toHaveTextContent(
        "Does it fit you?",
      );

      await userEvent.click(
        mentor.getByRole("checkbox", { name: /^Keep the CV to one page/ }),
      );
      expect(mentor.queryByText(/^One of them is off/)).toBeNull();
    });

    it("can be nothing, and the note still used word for word", async () => {
      fetchMock.mockImplementation(() =>
        Promise.resolve(
          replyWith({ ...sampleAnalyzeResourceWire(), guidelines: [] }),
        ),
      );
      const { store } = renderGuidance();

      await addNote("My mentor");
      expect(
        await card("My mentor").findByText(/^Nothing: it found no advice/),
      ).toBeInTheDocument();
      await userEvent.click(
        card("My mentor").getByRole("button", { name: "Use it word for word" }),
      );

      expect(workspaceOf(store).guidelines).toMatchObject([
        { origin: "user", text: TEXT },
      ]);
    });
  });

  it("says what went wrong, and can be tried again", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response("", { status: 503 })),
    );
    const { store } = renderGuidance();

    await addNote("My mentor");
    expect(await card("My mentor").findByRole("status")).toHaveTextContent(
      /Groq/,
    );
    expect(card("My mentor").getByText("Not read yet")).toBeInTheDocument();
    expect(workspaceOf(store).guidelines).toEqual([]);

    fetchMock.mockImplementation(() =>
      Promise.resolve(replyWith(sampleAnalyzeResourceWire())),
    );
    await press("Try again");
    await waitFor(() => {
      expect(workspaceOf(store).guidelines).toHaveLength(2);
    });
  });

  it("offers the larger model for a note that's too long for this one", async () => {
    const { defaultModel, fallbackModel } = PROVIDERS.groq;
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            error: {
              message:
                "Request too large for model on output tokens per minute: Limit 1000, Requested 1261.",
            },
          }),
          { status: 429 },
        ),
      ),
    );
    renderGuidance({ model: fallbackModel });

    await addNote("My mentor");

    expect(await card("My mentor").findByRole("status")).toHaveTextContent(
      `This is more than Groq takes at once with ${fallbackModel}. Add it as two or three shorter notes.`,
    );
    expect(
      screen.getByRole("button", { name: `Switch to ${defaultModel}` }),
    ).toBeInTheDocument();
  });

  it("keeps the note when it's cancelled", async () => {
    heldReply();
    const { store } = renderGuidance();

    await addNote("My mentor");
    await press("Cancel");

    expect(workspaceOf(store).resources).toMatchObject([
      { title: "My mentor", status: "pending" },
    ]);
    expect(card("My mentor").getByRole("button", { name: READ })).toBeEnabled();
  });

  it("keeps the note when the page is left, and stops reading", async () => {
    heldReply();
    const { store, unmount } = renderGuidance();

    await addNote("My mentor");
    unmount();

    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(workspaceOf(store).resources).toHaveLength(1);
  });

  it("saves the note without a key, and leads to the key setup", async () => {
    const { store } = renderGuidance({ withKey: false });

    await addNote("My mentor");

    expect(workspaceOf(store).resources).toHaveLength(1);
    expect(
      card("My mentor").getByRole("link", { name: "Set up AI" }),
    ).toHaveAttribute("href", "/ai");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads one at a time", async () => {
    const release = heldReply();
    renderGuidance();

    await addNote("My mentor");
    await addNote("My course");

    const next = () => card("My course").getByRole("button", { name: READ });
    expect(next()).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledOnce();

    await release();
    expect(next()).toBeEnabled();
    await userEvent.click(next());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
