import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PROVIDERS, type Workspace } from "../../../../src/core/index.ts";
import {
  itemAt,
  SAMPLE_CV,
  sampleImportCvWire,
  sampleWorkspace,
} from "../../../../src/core/testing/samples.ts";
import { fixtureFile } from "../../../utils/fixtureFiles.ts";
import { aiReply, press } from "../../../utils/guidance.tsx";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { memoryAiSettingsStore, renderApp } from "../../../utils/render.tsx";
import { EXAMPLE_TIME } from "../../../../src/components/examples/utils/ownData.ts";

// Vite's address for the worker means nothing to Node, where pdfjs finds its own
vi.mock("../../../../src/utils/sourceFiles/pdfWorker.ts", () => ({}));

const fetchMock = vi.fn<typeof fetch>();
const ADD = "Add what's ticked to your info";

function textField(): HTMLTextAreaElement {
  return screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });
}

function tickBox(name: string | RegExp): HTMLElement {
  return screen.getByRole("checkbox", { name });
}

function heading(name: string): Promise<HTMLElement> {
  return screen.findByRole("heading", { name });
}

interface RenderImportOptions {
  withKey?: boolean | undefined;
  workspace?: Workspace | undefined;
}

function renderImport({ withKey = true, workspace }: RenderImportOptions = {}) {
  const aiSettingsStore = memoryAiSettingsStore();
  if (withKey) {
    aiSettingsStore.save({
      provider: "groq",
      apiKey: "gsk_test1234",
      model: PROVIDERS.groq.defaultModel,
      remember: false,
    });
  }
  return renderApp({
    path: "/profile/import",
    store: storeWith(workspace),
    aiSettingsStore,
  });
}

async function goOnWith(text: string) {
  await userEvent.click(textField());
  await userEvent.paste(text);
  await press("Go on");
}

async function sortSample() {
  await goOnWith(SAMPLE_CV);
  await press("Sort it with AI");
  await heading("3. Look it over");
}

beforeEach(() => {
  sessionStorage.clear();
  fetchMock
    .mockReset()
    .mockImplementation(() => Promise.resolve(aiReply(sampleImportCvWire())));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the text of a CV", () => {
  test("comes from a file, to look over first", async () => {
    renderImport();

    await userEvent.upload(
      screen.getByLabelText("CV file"),
      await fixtureFile("careers-handout.pdf"),
    );

    expect(
      await screen.findByText(/^This is the text of careers-handout.pdf/),
    ).toBeVisible();
    expect(textField().value).toContain("YOUR CV: A CHECKLIST");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("says what to do when a file can't be read", async () => {
    renderImport();

    await userEvent.upload(
      screen.getByLabelText("CV file"),
      await fixtureFile("scan.pdf"),
    );

    expect(
      await screen.findByText(/^There's no text in that PDF/),
    ).toBeVisible();
  });

  test("has to be there, and no longer than the AI can take", async () => {
    renderImport();

    await press("Go on");
    expect(textField()).toHaveAccessibleDescription(
      /Choose a file or paste the text of your CV first/,
    );

    await goOnWith("Trained 5 new starters. ".repeat(700));
    expect(textField()).toHaveAccessibleDescription(
      /Too long: at most 15,000 characters, and this has 16,799/,
    );
  });
});

describe("what the AI gets", () => {
  test("is the text without who the person is, shown before it's sent", async () => {
    renderImport();

    await goOnWith(SAMPLE_CV);

    expect(await heading("2. What the AI gets")).toBeVisible();
    expect(screen.getByLabelText("Full name")).toHaveValue("Ada Westbrook");
    expect(screen.getByText("ada.westbrook@example.com")).toBeVisible();
    expect(screen.getByText("07700 900143")).toBeVisible();
    const sent = screen.getByRole("region", {
      name: "The text that goes to Groq",
    });
    expect(sent).toHaveTextContent("Dispenser, Harrow Lane Pharmacy");
    expect(sent).not.toHaveTextContent(/Westbrook|07700|Leeds/i);
    expect(fetchMock).not.toHaveBeenCalled();

    await press("Sort it with AI");
    await heading("3. Look it over");
    const { messages } = JSON.parse(
      fetchMock.mock.calls[0]?.[1]?.body as string,
    ) as { messages: { content: string }[] };
    const cv = messages.at(-1)?.content;
    expect(cv).toContain("Harrow Lane Pharmacy");
    expect(cv).not.toMatch(/westbrook|07700|Leeds/i);
  });

  test("follows the name the person gives", async () => {
    renderImport();
    await goOnWith("Baker at a hotel, 2019 - 2024.\nThey call me Noor.");

    expect(screen.getByLabelText("Full name")).toHaveAccessibleDescription(
      /No name was found/,
    );
    const sent = screen.getByRole("region", {
      name: "The text that goes to Groq",
    });
    expect(sent).toHaveTextContent("Noor");
    await userEvent.type(screen.getByLabelText("Full name"), "Noor");
    expect(sent).not.toHaveTextContent("Noor");
  });

  test("waits while the person gets a key", async () => {
    const { router } = renderImport({ withKey: false });
    await goOnWith(SAMPLE_CV);
    expect(
      screen.queryByRole("button", { name: "Sort it with AI" }),
    ).toBeNull();

    await userEvent.click(screen.getByRole("link", { name: "Set up AI" }));
    expect(router.state.location.pathname).toBe("/settings");
    await userEvent.type(screen.getByLabelText("Groq key"), "gsk_test1234");
    fetchMock.mockResolvedValueOnce(aiReply({ ok: true }));
    await press("Save and test");
    await userEvent.click(
      await screen.findByRole("link", { name: "Go on with importing your CV" }),
    );

    await press("Sort it with AI");
    expect(await heading("3. Look it over")).toBeVisible();
  });

  test("can be changed before it's sent", async () => {
    renderImport();
    await goOnWith(SAMPLE_CV);

    await press("Change the text");

    expect(textField()).toHaveValue(SAMPLE_CV);
  });
});

describe("looking it over", () => {
  test("adds what's ticked, and says what's left to fill in", async () => {
    const { store, router } = renderImport();
    await sortSample();

    expect(tickBox("Email: ada.westbrook@example.com")).toBeChecked();
    expect(tickBox("Stock Nudge")).toBeChecked();
    expect(tickBox("French")).toHaveAccessibleDescription(
      "Your CV doesn't say the level. You can fill that in afterwards.",
    );
    expect(tickBox("Weekend work at the market hall")).not.toBeChecked();
    expect(
      screen.getByText(/^Left out, since your CV doesn't say it/),
    ).toHaveTextContent("Vue");
    expect(workspaceOf(store).profile.work).toEqual([]);

    await userEvent.click(tickBox("Stock Nudge"));
    await userEvent.click(tickBox("Weekend work at the market hall"));
    await press(ADD);

    expect(workspaceOf(store).profile).toMatchObject({
      basics: {
        name: "Ada Westbrook",
        headline: "Junior Web Developer",
        links: [{ url: "https://github.example.com/ada-westbrook" }],
      },
      work: [{ organization: "Harrow Lane Pharmacy", startDate: "2019-03" }],
      projects: [],
      skills: [{ group: "Frontend", items: ["TypeScript", "React"] }],
      notes:
        "Former dispenser who learned to code in the evenings.\n\nWeekend work at the market hall",
    });
    expect(await heading("It's in your info")).toBeVisible();
    expect(
      within(screen.getByRole("main"))
        .getAllByRole("listitem")
        .map(({ textContent }) => textContent),
    ).toEqual(
      expect.arrayContaining(["Skills2 added", "Languages1 added1 to fill in"]),
    );

    await userEvent.click(
      screen.getByRole("link", { name: "Fill in what's missing" }),
    );
    expect(router.state.location.pathname).toBe("/profile/languages");
  });

  test("leaves what's there as it is, unless it's ticked", async () => {
    const workspace = sampleWorkspace();
    const job = itemAt(workspace.profile.work);
    job.organization = "Harrow Lane Pharmacy";
    job.role = "Dispenser";
    itemAt(workspace.profile.skills).items = ["React"];
    const { store } = renderImport({ workspace });
    const before = workspaceOf(store);
    await sortSample();

    const { name, headline } = workspace.profile.basics;
    expect(tickBox("Full name: Ada Westbrook")).not.toBeChecked();
    expect(tickBox("Full name: Ada Westbrook")).toHaveAccessibleDescription(
      `Takes the place of what you have: ${name}`,
    );
    expect(tickBox("Dispenser, Harrow Lane Pharmacy")).not.toBeChecked();
    expect(screen.getByText("Skills you have already: React.")).toBeVisible();

    await userEvent.click(tickBox(/^Headline/));
    await press(ADD);

    const { profile, drafts } = workspaceOf(store);
    expect(profile.basics.name).toBe(name);
    expect(profile.basics.headline).not.toBe(headline);
    expect(profile.work).toEqual(before.profile.work);
    expect(drafts.map(({ id }) => id)).toEqual(["draft_a1b2c3d4"]);
  });

  test("starts from nothing when the app holds an example", async () => {
    const { store } = renderImport({
      workspace: { ...sampleWorkspace(), updatedAt: EXAMPLE_TIME },
    });
    await sortSample();

    expect(
      screen.getByText(/^The app holds a made-up example now/),
    ).toBeVisible();
    expect(tickBox("Full name: Ada Westbrook")).toBeChecked();
    await press(ADD);

    const { profile, drafts, guidelines } = workspaceOf(store);
    expect(profile.basics.name).toBe("Ada Westbrook");
    expect(profile.work).toHaveLength(1);
    expect(drafts).toEqual([]);
    expect(guidelines.length).toBeGreaterThan(0);
  });

  test("is still there after a reload, and gone once it's in", async () => {
    const first = renderImport();
    await sortSample();
    first.unmount();

    const second = renderImport();
    expect(await heading("3. Look it over")).toBeVisible();
    await press(ADD);
    second.unmount();

    renderImport();
    expect(textField()).toHaveValue("");
  });

  test("starts afresh when what the tab kept can't be read", async () => {
    sessionStorage.setItem(
      "cv-guider:import",
      JSON.stringify({ text: SAMPLE_CV, name: "Ada Westbrook" }),
    );

    renderImport();

    expect(await heading("1. The text of your CV")).toBeVisible();
    expect(textField()).toHaveValue("");
  });
});
