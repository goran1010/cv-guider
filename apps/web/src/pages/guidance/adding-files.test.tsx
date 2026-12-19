import { PROVIDERS, SOURCE_TEXT_LIMIT } from "@cv-guider/core";
import { sampleAnalyzeResourceWire } from "@cv-guider/core/testing/samples.ts";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtureFile } from "../../test/fixture-files.ts";
import { storeWith, workspaceOf } from "../../test/render-with-store.tsx";
import { memoryAiSettingsStore, renderApp } from "../../test/render.tsx";

// Vite's address for the worker means nothing to Node, where pdfjs finds its own
vi.mock("../../source-files/pdf-worker.ts", () => ({}));

const fetchMock = vi.fn<typeof fetch>();
const READ = "See what the AI takes from it";
const EMAIL = "careers@westbrook.example.com";

function renderGuidance({ withKey = true } = {}) {
  const aiSettingsStore = memoryAiSettingsStore();
  if (withKey) {
    aiSettingsStore.save({
      provider: "groq",
      apiKey: "gsk_test1234",
      model: PROVIDERS.groq.defaultModel,
      remember: false,
    });
  }
  return renderApp({ path: "/guidance", store: storeWith(), aiSettingsStore });
}

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

const choose = (file: File) =>
  userEvent.upload(screen.getByLabelText("Source file"), file);

const drop = (files: File[]) => {
  fireEvent.drop(screen.getByRole("button", { name: "Add a file" }), {
    dataTransfer: { files, types: ["Files"] },
  });
};

const textField = () =>
  screen.findByRole<HTMLTextAreaElement>("textbox", { name: "Text" });

let handout: File;

beforeEach(async () => {
  handout = await fixtureFile("careers-handout.pdf");
  fetchMock.mockReset().mockImplementation(() =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify(sampleAnalyzeResourceWire()),
              },
            },
          ],
        }),
      ),
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("adding a file", () => {
  it("shows the text first, and sends only that", async () => {
    const { store } = renderGuidance();

    await choose(handout);
    const field = await textField();
    const form = screen.getByRole("form", { name: "Add careers-handout.pdf" });
    expect(field.value).toContain("YOUR CV: A CHECKLIST");
    expect(within(form).getByLabelText("Title")).toHaveValue("careers handout");
    expect(form).toHaveTextContent(
      /this text goes to Groq.*The file itself stays on your device/,
    );
    expect(
      screen.queryByRole("button", { name: "Use it word for word" }),
    ).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.clear(field);
    await userEvent.type(field, "Two pages at most.");
    await press(READ);

    await waitFor(() => {
      expect(workspaceOf(store).guidelines).toHaveLength(2);
    });
    expect(workspaceOf(store).resources).toMatchObject([
      {
        kind: "file",
        fileName: "careers-handout.pdf",
        title: "careers handout",
        content: "Two pages at most.",
        status: "analyzed",
      },
    ]);
    expect(fetchMock).toHaveBeenCalledOnce();
    const body = fetchMock.mock.calls[0]?.[1]?.body;
    expect(body).toEqual(expect.stringContaining("Two pages at most."));
    expect(body).toEqual(expect.not.stringContaining("A CHECKLIST"));
    expect(body).toEqual(expect.not.stringContaining("careers-handout.pdf"));
  });

  it("takes one that's dropped, and only one", async () => {
    renderGuidance();

    drop([handout, handout]);
    expect(await screen.findByText("Add one file at a time.")).toBeVisible();

    drop([handout]);
    expect((await textField()).value).toContain("YOUR CV: A CHECKLIST");
  });

  it("says what to do about one that can't be read, and goes on", async () => {
    renderGuidance();

    drop([await fixtureFile("scan.pdf")]);
    expect(
      await screen.findByText(/^There's no text in that PDF/),
    ).toHaveTextContent("type or paste the text as a note");

    await press("Add a note");
    expect(screen.getByRole("form", { name: "Add a note" })).toBeVisible();
  });

  it("says at once when there's too much text in it", async () => {
    const { store } = renderGuidance();

    await choose(new File(["Tip. ".repeat(20_000)], "guide.txt"));

    expect(await textField()).toHaveAccessibleDescription(
      /Too long: at most 75,000 characters, and this has 99,999. Keep the part about CVs./,
    );
    await press(READ);
    expect(workspaceOf(store).resources).toEqual([]);
    expect(SOURCE_TEXT_LIMIT).toBe(75_000);
  });

  it("puts the keyboard back on the button after cancelling", async () => {
    renderGuidance();

    await choose(handout);
    await textField();
    await press("Cancel");

    expect(screen.getByRole("button", { name: "Add a file" })).toHaveFocus();
  });

  it("keeps the text without a key, to be changed or read later", async () => {
    const { store } = renderGuidance({ withKey: false });

    await choose(handout);
    expect((await textField()).closest("form")?.textContent).toContain(
      "The AI needs a free key of your own to read it.",
    );
    await press(READ);
    expect(
      screen.getByText("Your file careers-handout.pdf"),
    ).toBeInTheDocument();

    await press("Change the text");
    const field = await textField();
    await userEvent.clear(field);
    await userEvent.type(field, "One page.");
    await press("Save");
    expect(workspaceOf(store).resources).toMatchObject([
      { kind: "file", content: "One page.", status: "pending" },
    ]);
  });
});

describe("contact details in the text", () => {
  it("are pointed out before it's sent, and can be taken out", async () => {
    renderGuidance();

    await choose(handout);
    const field = await textField();
    expect(screen.getByText(/^There are contact details/)).toHaveTextContent(
      `There are contact details in the text: ${EMAIL}. The AI doesn't need them.`,
    );

    await press("Take them out");
    expect(field.value).toContain("Tell us how you got on! [email]");
    expect(field).toHaveFocus();
    expect(screen.queryByText(/^There are contact details/)).toBeNull();
  });

  it("don't hold up a note that needs them", async () => {
    const { store } = renderGuidance();

    await press("Add a note");
    await userEvent.type(screen.getByLabelText("Title"), "From my mentor");
    await userEvent.click(await textField());
    await userEvent.paste(
      "a@example.com b@example.com 07700 900123 (555) 555-0123",
    );
    expect(screen.getByText(/^There are contact details/)).toHaveTextContent(
      "a@example.com, b@example.com, 07700 900123 and 1 more.",
    );

    await press("Use it word for word");
    expect(workspaceOf(store).guidelines).toHaveLength(1);
  });
});
