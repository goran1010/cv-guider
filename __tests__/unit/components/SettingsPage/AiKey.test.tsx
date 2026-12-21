import { screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  AI_SETTINGS_KEY,
  createAiSettingsStore,
} from "../../../../src/utils/aiSettingsStore.ts";
import { PROVIDERS, type AiSettings } from "../../../../src/core/index.ts";
import { memoryAiSettingsStore, renderApp } from "../../../utils/render.tsx";
import { memoryStorage } from "../../../../src/utils/memoryStorage.ts";

const SAVED: AiSettings = {
  provider: "groq",
  apiKey: "gsk_saved1234",
  model: PROVIDERS.groq.defaultModel,
  remember: false,
};

function savedStore(settings: Partial<AiSettings> = {}) {
  const store = memoryAiSettingsStore();
  store.save({ ...SAVED, ...settings });
  return store;
}

const save = () =>
  userEvent.click(screen.getByRole("button", { name: "Save and test" }));
const testKey = () =>
  userEvent.click(screen.getByRole("button", { name: "Test my key" }));

const fetchMock = vi.fn<typeof fetch>();

function reply(body: unknown, init?: ResponseInit) {
  return Promise.resolve(new Response(JSON.stringify(body), init));
}

const goodReply = () =>
  reply({ choices: [{ message: { content: '{"ok":true}' } }] });

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(goodReply);
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AiKey", () => {
  test("saves a pasted key with the recommended model, for the session", async () => {
    const { aiSettingsStore } = renderApp({ path: "/settings" });

    expect(screen.getByRole("radio", { name: "Groq" })).toBeChecked();
    await userEvent.type(screen.getByLabelText("Groq key"), " gsk_test5678 ");
    await save();

    expect(aiSettingsStore.getState()).toEqual({
      ...SAVED,
      apiKey: "gsk_test5678",
    });
    expect(screen.getByText("ends in 5678")).toBeInTheDocument();
    expect(screen.getByText("until you close this tab")).toBeInTheDocument();
    expect(screen.queryByText(/gsk_test/)).not.toBeInTheDocument();
  });

  test("explains getting a key and what happens to the data, per provider", async () => {
    renderApp({ path: "/settings" });

    expect(
      screen.getByRole("link", { name: "Groq's API keys page" }),
    ).toHaveAttribute("href", "https://console.groq.com/keys");
    expect(
      screen.getByText(/Your name, contact details and photo are left out/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^Groq doesn't keep what you send by default/),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Gemini" }));

    expect(
      screen.getByRole("link", {
        name: "the API keys page in Google AI Studio",
      }),
    ).toHaveAttribute("href", "https://aistudio.google.com/apikey");
    expect(
      screen.getByText(/ask you not to send personal information/),
    ).toBeInTheDocument();
  });

  test("says that a key is free, and leads to one step by step", async () => {
    renderApp({ path: "/settings" });
    const steps = () =>
      screen.getAllByRole("listitem").map(({ textContent }) => textContent);

    expect(screen.getByText(/needs no payment card/)).toBeInTheDocument();
    expect(
      screen.getByText("Both are free, and you need only one."),
    ).toBeInTheDocument();
    expect(steps()).toContain(
      "Press Create API Key, type a name for it, such as CVGuider, and press Submit.",
    );
    expect(steps()).toContain(
      "Come back here, paste it into Groq key below and press Save and test.",
    );
    expect(
      screen.getByText(/You don't need Groq's Developer plan/),
    ).toBeVisible();

    await userEvent.click(screen.getByRole("radio", { name: "Gemini" }));

    expect(steps()).toContain("Copy the key from the list.");
    expect(
      screen.getByText(/make the key in a project without billing/),
    ).toBeVisible();
  });

  test("never shows a key in the open", () => {
    renderApp({ path: "/settings" });

    expect(screen.getByLabelText("Groq key")).toHaveAttribute(
      "type",
      "password",
    );
  });

  test("remembers the key only when told to", async () => {
    const { aiSettingsStore } = renderApp({ path: "/settings" });

    const remember = screen.getByRole("checkbox", {
      name: "Remember my key on this device",
    });
    expect(remember).not.toBeChecked();
    await userEvent.click(remember);
    await userEvent.type(screen.getByLabelText("Groq key"), "gsk_test");
    await save();

    expect(aiSettingsStore.getState()?.remember).toBe(true);
    expect(screen.getByText("on this device")).toBeInTheDocument();
  });

  test("says so when the browser couldn't remember the key", async () => {
    const device = memoryStorage();
    vi.spyOn(device, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const session = memoryStorage();
    renderApp({
      path: "/settings",
      aiSettingsStore: createAiSettingsStore({ session, device }),
    });

    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.type(screen.getByLabelText("Groq key"), "gsk_test");
    await save();

    expect(
      screen.getByText(/the key is kept only until you close this tab/),
    ).toBeInTheDocument();
    expect(session.getItem(AI_SETTINGS_KEY)).not.toBeNull();
  });

  test("doesn't offer to remember when the browser blocks storage", () => {
    renderApp({
      path: "/settings",
      aiSettingsStore: createAiSettingsStore({
        session: memoryStorage(),
        device: memoryStorage(),
        canRemember: false,
      }),
    });

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  test.each([
    ["nothing", " ", "Paste your key."],
    ["a key with a space", "gsk_te st", /no spaces or line breaks/],
    ["a Gemini key", "AIzaTest", /looks like a Gemini key/],
  ])("refuses %s as a Groq key", async (_, text, message) => {
    const { aiSettingsStore } = renderApp({ path: "/settings" });

    await userEvent.type(screen.getByLabelText("Groq key"), text);
    await save();

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText("Groq key")).toBeInvalid();
    expect(aiSettingsStore.getState()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("clears the key when the provider changes, and brings the saved one back", async () => {
    renderApp({ path: "/settings", aiSettingsStore: savedStore() });
    await userEvent.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.getByLabelText("Groq key")).toHaveValue(SAVED.apiKey);

    await userEvent.click(screen.getByRole("radio", { name: "Gemini" }));
    expect(screen.getByLabelText("Gemini key")).toHaveValue("");
    expect(screen.getByLabelText("Model")).toHaveValue(
      PROVIDERS.gemini.defaultModel,
    );

    await userEvent.click(screen.getByRole("radio", { name: "Groq" }));
    expect(screen.getByLabelText("Groq key")).toHaveValue(SAVED.apiKey);
  });

  test("takes another model by its ID", async () => {
    const { aiSettingsStore } = renderApp({ path: "/settings" });

    await userEvent.type(screen.getByLabelText("Groq key"), "gsk_test");
    await userEvent.selectOptions(
      screen.getByLabelText("Model"),
      "Another model",
    );
    await save();
    expect(screen.getByText("Type the model's ID.")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Model ID"), "some/model");
    await save();

    expect(aiSettingsStore.getState()?.model).toBe("some/model");
  });

  test("opens a typed-in model for changing", async () => {
    renderApp({
      path: "/settings",
      aiSettingsStore: savedStore({ model: "some/model" }),
    });

    await userEvent.click(screen.getByRole("button", { name: "Change" }));

    expect(screen.getByLabelText("Model")).toHaveDisplayValue("Another model");
    expect(screen.getByLabelText("Model ID")).toHaveValue("some/model");
  });

  test("leaves the saved key alone when a change is cancelled", async () => {
    const { aiSettingsStore } = renderApp({
      path: "/settings",
      aiSettingsStore: savedStore(),
    });

    await userEvent.click(screen.getByRole("button", { name: "Change" }));
    await userEvent.clear(screen.getByLabelText("Groq key"));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(aiSettingsStore.getState()).toEqual(SAVED);
    expect(screen.getByText("ends in 1234")).toBeInTheDocument();
  });

  describe("testing the key", () => {
    test("happens on saving, and goes only to the chosen provider", async () => {
      renderApp({ path: "/settings" });

      await userEvent.type(screen.getByLabelText("Groq key"), "gsk_test");
      await save();

      expect(
        await screen.findByText("It works: Groq answered."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Start with your info" }),
      ).toHaveAttribute("href", "/profile/basics");
      expect(fetchMock).toHaveBeenCalledOnce();
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
      expect(init?.headers).toMatchObject({ Authorization: "Bearer gsk_test" });
    });

    test.each([
      [
        "a wrong key",
        { message: "Invalid API Key" },
        { status: 401 },
        /Groq didn't accept the API key/,
      ],
      [
        "a used-up quota",
        { message: "Rate limit reached" },
        { status: 429, headers: { "retry-after": "17" } },
        /Try again in 17 seconds/,
      ],
      [
        "a model that doesn't exist",
        { message: "The model `x` does not exist" },
        { status: 404 },
        /The model `x` does not exist/,
      ],
    ])("says what's wrong with %s", async (_, error, init, message) => {
      fetchMock.mockImplementation(() => reply({ error }, init));
      renderApp({ path: "/settings", aiSettingsStore: savedStore() });

      await testKey();

      expect(await screen.findByText(message)).toBeInTheDocument();
    });

    test("says when the provider can't be reached", async () => {
      fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
      renderApp({ path: "/settings", aiSettingsStore: savedStore() });

      await testKey();

      expect(
        await screen.findByText(/Couldn't reach Groq/),
      ).toBeInTheDocument();
    });

    test("suggests waiting when Google refuses a key, as new ones need a minute", async () => {
      fetchMock.mockImplementation(() =>
        reply({ error: { message: "Unauthenticated" } }, { status: 401 }),
      );
      renderApp({
        path: "/settings",
        aiSettingsStore: savedStore({ provider: "gemini", apiKey: "AQ.test" }),
      });

      await testKey();

      expect(await screen.findByText(/wait a minute/)).toBeInTheDocument();
    });

    test("drops the result when the key changes meanwhile", async () => {
      let answer: (response: Response) => void = () => undefined;
      fetchMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      );
      renderApp({ path: "/settings", aiSettingsStore: savedStore() });

      await testKey();
      expect(screen.getByText("Testing your key with Groq...")).toBeVisible();
      await userEvent.click(screen.getByRole("button", { name: "Change" }));
      answer(await goodReply());
      await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });
  });

  test("forgets the key only after confirmation", async () => {
    const { aiSettingsStore } = renderApp({
      path: "/settings",
      aiSettingsStore: savedStore(),
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Forget my key" }),
    );
    expect(aiSettingsStore.getState()).not.toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Yes, forget my key" }),
    );

    expect(aiSettingsStore.getState()).toBeNull();
    await waitFor(() => {
      expect(screen.getByLabelText("Groq key")).toHaveValue("");
    });
  });
});
