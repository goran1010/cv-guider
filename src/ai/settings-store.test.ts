import { describe, expect, it, vi } from "vitest";
import type { AiSettings } from "../core/index.ts";
import { memoryStorage } from "../utils/memoryStorage.ts";
import {
  AI_SETTINGS_KEY,
  createAiSettingsStore,
} from "../utils/aiSettingsStore.ts";

const settings: AiSettings = {
  provider: "groq",
  apiKey: "gsk_test",
  model: "openai/gpt-oss-120b",
  remember: false,
};
const remembered: AiSettings = { ...settings, remember: true };

function storages() {
  return { session: memoryStorage(), device: memoryStorage() };
}

describe("createAiSettingsStore", () => {
  it("starts without a key and writes nothing", () => {
    const { session, device } = storages();
    const store = createAiSettingsStore({ session, device });

    expect(store.getState()).toBeNull();
    expect(session.length + device.length).toBe(0);
  });

  it("keeps a key for the session only, unless told to remember it", () => {
    const { session, device } = storages();
    createAiSettingsStore({ session, device }).save(settings);

    expect(device.length).toBe(0);
    expect(createAiSettingsStore({ session, device }).getState()).toEqual(
      settings,
    );
    const newSession = { session: memoryStorage(), device };
    expect(createAiSettingsStore(newSession).getState()).toBeNull();
  });

  it("keeps a remembered key on the device", () => {
    const { session, device } = storages();
    createAiSettingsStore({ session, device }).save(remembered);

    expect(session.length).toBe(0);
    const newSession = { session: memoryStorage(), device };
    expect(createAiSettingsStore(newSession).getState()).toEqual(remembered);
  });

  it("clears the device's copy when remembering is switched off", () => {
    const { session, device } = storages();
    const store = createAiSettingsStore({ session, device });
    store.save(remembered);
    store.save(settings);

    expect(device.length).toBe(0);
    expect(store.getState()).toEqual(settings);
  });

  it("falls back to the session when the device's storage is full", () => {
    const { session, device } = storages();
    vi.spyOn(device, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const store = createAiSettingsStore({ session, device });

    expect(store.save(remembered)).toEqual(settings);
    expect(session.getItem(AI_SETTINGS_KEY)).not.toBeNull();
  });

  it("works for the tab when the browser blocks storage", () => {
    const store = createAiSettingsStore({ ...storages(), canRemember: false });

    expect(store.save(remembered)).toEqual(settings);
    expect(store.getState()).toEqual(settings);
  });

  it.each([
    ["text that isn't JSON", "{not json"],
    ["another shape", JSON.stringify({ provider: "groq" })],
    [
      "a provider it doesn't know",
      JSON.stringify({ ...settings, provider: "other" }),
    ],
  ])("counts %s as no key", (_, raw) => {
    const { session, device } = storages();
    device.setItem(AI_SETTINGS_KEY, raw);

    expect(createAiSettingsStore({ session, device }).getState()).toBeNull();
  });

  it("forgets the key everywhere and tells subscribers", () => {
    const { session, device } = storages();
    const store = createAiSettingsStore({ session, device });
    store.save(remembered);
    const listener = vi.fn();
    store.subscribe(listener);

    store.forget();

    expect(store.getState()).toBeNull();
    expect(session.length + device.length).toBe(0);
    expect(listener).toHaveBeenCalledOnce();
  });

  it("picks up what another tab saved on the device", () => {
    const { session, device } = storages();
    const store = createAiSettingsStore({ session, device });
    createAiSettingsStore({ session: memoryStorage(), device }).save(
      remembered,
    );

    store.reload();

    expect(store.getState()).toEqual(remembered);
  });
});
