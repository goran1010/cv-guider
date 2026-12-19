import { PROVIDERS, type AiSettings } from "@cv-guider/core";
import { screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  AI_SETTINGS_KEY,
  createAiSettingsStore,
} from "../../ai/settings-store.ts";
import { memoryAiSettingsStore, renderApp } from "../../test/render.tsx";
import { memoryStorage } from "../../workspace/memory-storage.ts";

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
  userEvent.click(screen.getByRole("button", { name: "Save" }));

describe("AiPage", () => {
  it("is in the main navigation", () => {
    renderApp({ path: "/ai" });

    expect(
      screen.getByRole("link", { name: "AI", current: "page" }),
    ).toBeInTheDocument();
  });

  it("saves a pasted key with the recommended model, for the session", async () => {
    const { aiSettingsStore } = renderApp({ path: "/ai" });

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

  it("explains getting a key and what happens to the data, per provider", async () => {
    renderApp({ path: "/ai" });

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

  it("never shows a key in the open", () => {
    renderApp({ path: "/ai" });

    expect(screen.getByLabelText("Groq key")).toHaveAttribute(
      "type",
      "password",
    );
  });

  it("remembers the key only when told to", async () => {
    const { aiSettingsStore } = renderApp({ path: "/ai" });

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

  it("says so when the browser couldn't remember the key", async () => {
    const device = memoryStorage();
    vi.spyOn(device, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const session = memoryStorage();
    renderApp({
      path: "/ai",
      aiSettingsStore: createAiSettingsStore({ session, device }),
    });

    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.type(screen.getByLabelText("Groq key"), "gsk_test");
    await save();

    expect(screen.getByRole("status")).toHaveTextContent(
      "the key is kept only until you close this tab",
    );
    expect(session.getItem(AI_SETTINGS_KEY)).not.toBeNull();
  });

  it("doesn't offer to remember when the browser blocks storage", () => {
    renderApp({
      path: "/ai",
      aiSettingsStore: createAiSettingsStore({
        session: memoryStorage(),
        device: memoryStorage(),
        canRemember: false,
      }),
    });

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it.each([
    ["nothing", " ", "Paste your key."],
    ["a key with a space", "gsk_te st", /no spaces or line breaks/],
    ["a Gemini key", "AIzaTest", /looks like a Gemini key/],
  ])("refuses %s as a Groq key", async (_, text, message) => {
    const { aiSettingsStore } = renderApp({ path: "/ai" });

    await userEvent.type(screen.getByLabelText("Groq key"), text);
    await save();

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText("Groq key")).toBeInvalid();
    expect(aiSettingsStore.getState()).toBeNull();
  });

  it("clears the key when the provider changes, and brings the saved one back", async () => {
    renderApp({ path: "/ai", aiSettingsStore: savedStore() });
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

  it("takes another model by its ID", async () => {
    const { aiSettingsStore } = renderApp({ path: "/ai" });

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

  it("opens a typed-in model for changing", async () => {
    renderApp({
      path: "/ai",
      aiSettingsStore: savedStore({ model: "some/model" }),
    });

    await userEvent.click(screen.getByRole("button", { name: "Change" }));

    expect(screen.getByLabelText("Model")).toHaveDisplayValue("Another model");
    expect(screen.getByLabelText("Model ID")).toHaveValue("some/model");
  });

  it("leaves the saved key alone when a change is cancelled", async () => {
    const { aiSettingsStore } = renderApp({
      path: "/ai",
      aiSettingsStore: savedStore(),
    });

    await userEvent.click(screen.getByRole("button", { name: "Change" }));
    await userEvent.clear(screen.getByLabelText("Groq key"));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(aiSettingsStore.getState()).toEqual(SAVED);
    expect(screen.getByText("ends in 1234")).toBeInTheDocument();
  });

  it("forgets the key only after confirmation", async () => {
    const { aiSettingsStore } = renderApp({
      path: "/ai",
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
