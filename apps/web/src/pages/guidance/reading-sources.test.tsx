import { PROVIDERS, SOURCE_PART_LIMIT } from "@cv-guider/core";
import {
  itemAt,
  sampleAnalyzeResourceWire,
} from "@cv-guider/core/testing/samples.ts";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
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
        await card("My mentor").findByText("No guidelines from it."),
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

  describe("a long text", () => {
    const START = "Start of the guide.";
    const END = "End of the guide.";
    const longText = `${START} ${"Be brief. ".repeat(SOURCE_PART_LIMIT / 10)}\n\n${END}`;
    const unavailable = () =>
      Promise.resolve(new Response("", { status: 503 }));
    const requests = () => fetchMock.mock.calls.map(([, init]) => init?.body);

    async function addLongNote() {
      await press("Add a note");
      await userEvent.type(screen.getByLabelText("Title"), "Careers guide");
      await userEvent.click(screen.getByLabelText("Text"));
      await userEvent.paste(longText);
      await press(READ);
    }

    it("is read in parts, and says which one it's on", async () => {
      const release = heldReply();
      const { store } = renderGuidance();

      await addLongNote();
      expect(card("Careers guide").getByRole("status")).toHaveTextContent(
        /Reading part 1 of 2 with Groq.*about one part a minute/,
      );
      const releaseSecond = heldReply();
      await release();
      expect(card("Careers guide").getByRole("status")).toHaveTextContent(
        "Reading part 2 of 2",
      );
      expect(workspaceOf(store).guidelines).toEqual([]);

      await releaseSecond();
      expect(workspaceOf(store).resources).toMatchObject([
        { status: "analyzed" },
      ]);
      // both parts gave the same two
      expect(workspaceOf(store).guidelines).toHaveLength(2);
      expect(requests()).toEqual([
        expect.stringContaining(START),
        expect.stringContaining(END),
      ]);
    });

    it("goes on from the part it stopped at", async () => {
      const { store } = renderGuidance();
      fetchMock
        .mockImplementationOnce(() =>
          Promise.resolve(replyWith(sampleAnalyzeResourceWire())),
        )
        .mockImplementation(unavailable);

      await addLongNote();
      await waitFor(() => {
        expect(card("Careers guide").getByRole("status")).toHaveTextContent(
          "It stopped at part 2 of 2, and goes on from there when you try again.",
        );
      });

      fetchMock
        .mockClear()
        .mockImplementation(() =>
          Promise.resolve(replyWith(sampleAnalyzeResourceWire())),
        );
      await press("Try again");
      await waitFor(() => {
        expect(workspaceOf(store).guidelines).toHaveLength(2);
      });
      expect(requests()).toEqual([expect.stringContaining(END)]);

      // once it's done, reading it again starts from the beginning
      fetchMock.mockClear();
      await press("Read it again");
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledTimes(2);
      });
    });

    it("says beforehand what that takes", async () => {
      const { unmount, ...app } = renderGuidance({ withKey: false });
      await press("Add a note");
      await userEvent.type(screen.getByLabelText("Title"), "Careers guide");
      await userEvent.click(screen.getByLabelText("Text"));
      await userEvent.paste(longText);
      await press(READ);
      unmount();
      const aiSettingsStore = memoryAiSettingsStore();
      aiSettingsStore.save({
        provider: "groq",
        apiKey: "gsk_test1234",
        model: PROVIDERS.groq.defaultModel,
        remember: false,
      });
      renderApp({ path: "/guidance", store: app.store, aiSettingsStore });

      await userEvent.click(screen.getByText("Careers guide"));
      expect(
        card("Careers guide").getByText(
          "The text goes to Groq, in 2 parts because it's long. On the free plan that takes about 2 minutes.",
        ),
      ).toBeInTheDocument();
    });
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

describe("a note that's been read", () => {
  const VOICE =
    "Write in a human voice instead of listing jobs and technologies";
  const { fallbackModel } = PROVIDERS.groq;

  async function readNote() {
    const app = renderGuidance();
    await addNote("My mentor");
    await card("My mentor").findByText("2 of 2 on");
    fetchMock.mockClear();
    return app;
  }
  const pressOnCard = (name: string) =>
    userEvent.click(card("My mentor").getByRole("button", { name }));

  async function change(field: "Title" | "Text", value: string) {
    await pressOnCard("Change the note");
    const input = card("My mentor").getByRole("textbox", { name: field });
    await userEvent.clear(input);
    await userEvent.type(input, value);
    await pressOnCard("Save");
  }

  it("is read again at once when nothing would be lost", async () => {
    const { store } = await readNote();
    const before = workspaceOf(store).guidelines.map(({ id }) => id);

    await pressOnCard("Read it again");

    expect(fetchMock).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(workspaceOf(store).guidelines[0]?.id).not.toBe(before[0]);
    });
    expect(workspaceOf(store).guidelines).toHaveLength(2);
  });

  it("asks first when changed guidelines would be replaced", async () => {
    await readNote();
    await userEvent.click(
      card("My mentor").getByRole("checkbox", { name: VOICE }),
    );

    await pressOnCard("Read it again");
    expect(
      screen.getByRole("dialog", {
        name: 'Have the AI read "My mentor" again?',
      }),
    ).toHaveAccessibleDescription(
      "You changed 1 of the guidelines from it, and that's undone.",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    await press("Yes, read it");
    expect(
      await card("My mentor").findByRole("checkbox", { name: VOICE }),
    ).toBeChecked();
  });

  it("asks first when recommendations for a CV rest on it", async () => {
    const { store } = await readNote();
    act(() => {
      store.update((workspace) => {
        const { profile, drafts } = fixtureWorkspace("self-taught-developer");
        const draft = itemAt(drafts);
        const recommendation = itemAt(draft.approach?.recommendations ?? []);
        recommendation.basis = {
          guidelineIds: [itemAt(workspace.guidelines).id],
          preferences: false,
          general: false,
        };
        return { ...workspace, profile, drafts };
      });
    });

    await pressOnCard("Read it again");

    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      "1 recommendation for your CVs goes with it.",
    );
  });

  it("keeps what it gave when reading it again fails", async () => {
    const { store } = await readNote();
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response("", { status: 503 })),
    );

    await pressOnCard("Read it again");

    expect(
      await card("My mentor").findByRole("button", {
        name: `Switch to ${fallbackModel}`,
      }),
    ).toBeInTheDocument();
    expect(workspaceOf(store).guidelines).toHaveLength(2);
  });

  it("says when its text was changed since", async () => {
    const { store } = await readNote();

    await change("Text", "Two pages are fine.");

    expect(workspaceOf(store).resources).toMatchObject([
      { content: "Two pages are fine.", status: "pending" },
    ]);
    expect(
      card("My mentor").getByText(/^You changed the text after the AI read it/),
    ).toBeInTheDocument();
    expect(
      card("My mentor").getByRole("button", { name: "Change the note" }),
    ).toHaveFocus();

    await pressOnCard("Read it again");
    await waitFor(() => {
      expect(card("My mentor").queryByText(/^You changed the text/)).toBeNull();
    });
    expect(fetchMock.mock.calls[0]?.[1]?.body).toContain("Two pages are fine.");
  });

  it("takes a new title without being read again", async () => {
    const { store } = await readNote();

    await change("Title", "Ana");

    expect(workspaceOf(store).resources).toMatchObject([
      { title: "Ana", status: "analyzed" },
    ]);
    expect(card("Ana").queryByText(/^You changed the text/)).toBeNull();
  });
});

it("changes a note used word for word along with its guideline", async () => {
  const { store } = renderGuidance({ withKey: false });
  await addNote("My mentor", "Use it word for word");

  await press("Change the note");
  const text = card("My mentor").getByRole("textbox", { name: "Text" });
  await userEvent.clear(text);
  await userEvent.type(text, "Two pages are fine.");
  await press("Save");

  expect(workspaceOf(store)).toMatchObject({
    resources: [{ content: "Two pages are fine." }],
    guidelines: [{ origin: "user", text: "Two pages are fine." }],
  });
});
