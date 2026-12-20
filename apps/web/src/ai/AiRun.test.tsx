import { PROVIDERS, checkKey, type AiSettings } from "@cv-guider/core";
import { act, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryAiSettingsStore } from "../test/render.tsx";
import type { InputProblem } from "./AiActions.tsx";
import { AiRun } from "./AiRun.tsx";
import { AiSettingsStoreContext } from "./context.ts";

const SETTINGS: AiSettings = {
  provider: "groq",
  apiKey: "gsk_test1234",
  model: PROVIDERS.groq.defaultModel,
  remember: false,
};

const fetchMock = vi.fn<typeof fetch>();

const goodReply = () =>
  new Response(
    JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }),
  );

// a reply that comes when it's told to, unless the request is cancelled first
function heldReply() {
  let release: (() => void) | undefined;
  fetchMock.mockImplementationOnce(
    (_, init) =>
      new Promise((resolve, reject) => {
        release = () => {
          resolve(goodReply());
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

const signalSent = () => fetchMock.mock.calls[0]?.[1]?.signal;

function renderRun({
  settings = SETTINGS,
  confirm,
  problems = [],
  warning,
}: {
  settings?: AiSettings | null;
  confirm?: ComponentProps<typeof AiRun>["confirm"];
  problems?: InputProblem[];
  warning?: string;
} = {}) {
  const store = memoryAiSettingsStore();
  if (settings) store.save(settings);
  const onDone = vi.fn();
  const result = render(
    <AiSettingsStoreContext value={store}>
      <MemoryRouter>
        <AiRun
          label="Think"
          confirm={confirm}
          problems={problems}
          warning={() => warning}
          work={async (client, signal) => {
            await checkKey(client, { signal });
            return "thought";
          }}
          onDone={onDone}
        />
      </MemoryRouter>
    </AiSettingsStoreContext>,
  );
  return { ...result, onDone, store };
}

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(() => Promise.resolve(goodReply()));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AiRun", () => {
  it("leads to the key setup when there's no key", () => {
    renderRun({ settings: null });

    expect(screen.getByRole("link", { name: "Set up AI" })).toHaveAttribute(
      "href",
      "/settings#ai",
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says who it's waiting for, then hands over the result", async () => {
    const release = heldReply();
    const { onDone } = renderRun();

    await press("Think");
    expect(screen.getByRole("status")).toHaveTextContent(
      `Waiting for Groq (${PROVIDERS.groq.defaultModel})`,
    );
    expect(onDone).not.toHaveBeenCalled();

    await release();
    expect(onDone).toHaveBeenCalledExactlyOnceWith("thought", false);
    expect(screen.getByRole("button", { name: "Think" })).toBeInTheDocument();
  });

  it("stops on Cancel", async () => {
    heldReply();
    const { onDone } = renderRun();

    await press("Think");
    await press("Cancel");

    expect(signalSent()?.aborted).toBe(true);
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("stops when its page is left", async () => {
    heldReply();
    const { unmount, onDone } = renderRun();

    await press("Think");
    unmount();

    expect(signalSent()?.aborted).toBe(true);
    expect(onDone).not.toHaveBeenCalled();
  });

  it("asks first when it would replace something", async () => {
    const { onDone } = renderRun({
      confirm: { question: "Think again?", label: "Replace the old thought" },
    });

    await press("Think");
    expect(fetchMock).not.toHaveBeenCalled();
    await press("Replace the old thought");

    expect(onDone).toHaveBeenCalledOnce();
  });

  it("lists what to fix instead of running", () => {
    renderRun({
      problems: [
        { text: "Work in your profile: 2 to fix", to: "/profile/work" },
        { text: "What this CV is for: 1 to fix" },
      ],
    });

    expect(
      screen.getByRole("link", { name: "Work in your profile: 2 to fix" }),
    ).toHaveAttribute("href", "/profile/work");
    expect(screen.getByRole("status")).toHaveTextContent(
      "What this CV is for: 1 to fix",
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("warns, but still runs", async () => {
    const { onDone } = renderRun({ warning: "This is a lot of text" });

    expect(screen.getByRole("status")).toHaveTextContent(
      "This is a lot of text",
    );
    await press("Think");

    expect(onDone).toHaveBeenCalledOnce();
  });

  describe("when it fails", () => {
    const failWith = (status: number, headers: HeadersInit = {}) => {
      fetchMock.mockResolvedValueOnce(new Response("{}", { status, headers }));
    };

    it("can be tried again without asking first", async () => {
      failWith(503);
      const { onDone } = renderRun({
        confirm: { question: "Think again?", label: "Replace the old thought" },
      });

      await press("Think");
      await press("Replace the old thought");
      expect(screen.getByRole("status")).toHaveTextContent(
        "Groq had a problem on its side (503)",
      );
      await press("Try again");

      expect(onDone).toHaveBeenCalledOnce();
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });

    it("still knows which way was chosen when it's tried again", async () => {
      failWith(503);
      const { onDone } = renderRun({
        confirm: {
          question: "Think again?",
          label: "Replace it",
          note: "The old thought goes.",
          alternativeLabel: "Keep both",
        },
      });

      await press("Think");
      expect(screen.getByText("The old thought goes.")).toBeInTheDocument();
      await press("Keep both");
      await press("Try again");

      expect(onDone).toHaveBeenCalledExactlyOnceWith("thought", true);
    });

    it("can switch to the other model, which stays chosen", async () => {
      failWith(429, { "retry-after": "40000" });
      const { onDone, store } = renderRun();

      await press("Think");
      expect(screen.getByRole("status")).toHaveTextContent(
        "Try again in about 11 hours.",
      );
      await press(`Switch to ${PROVIDERS.groq.fallbackModel}`);

      expect(onDone).toHaveBeenCalledOnce();
      expect(store.getState()?.model).toBe(PROVIDERS.groq.fallbackModel);
      expect(fetchMock.mock.calls[1]?.[1]?.body).toContain(
        PROVIDERS.groq.fallbackModel,
      );
    });

    it("offers the default model to somebody on another one", async () => {
      failWith(503);
      renderRun({ settings: { ...SETTINGS, model: "my-own-choice" } });

      await press("Think");

      expect(
        screen.getByRole("button", {
          name: `Switch to ${PROVIDERS.groq.defaultModel}`,
        }),
      ).toBeInTheDocument();
    });

    it("leads to the settings when the key is refused", async () => {
      failWith(401);
      renderRun();

      await press("Think");

      expect(
        screen.getByRole("link", { name: "Check your AI settings" }),
      ).toHaveAttribute("href", "/settings#ai");
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
  });

  it("waits out a short rate limit by itself", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("{}", { status: 429, headers: { "retry-after": "1" } }),
    );
    const { onDone } = renderRun();

    await press("Think");
    expect(screen.getByRole("status")).toHaveTextContent(
      "This carries on by itself",
    );

    await waitFor(
      () => {
        expect(onDone).toHaveBeenCalledOnce();
      },
      { timeout: 3_000 },
    );
  });
});
