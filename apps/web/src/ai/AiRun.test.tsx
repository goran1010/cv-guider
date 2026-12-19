import { PROVIDERS, checkKey, type AiSettings } from "@cv-guider/core";
import { act, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryAiSettingsStore } from "../test/render.tsx";
import { AiRun, type InputProblem } from "./AiRun.tsx";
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
  confirmLabel,
  problems = [],
  warning,
}: {
  settings?: AiSettings | null;
  confirmLabel?: string;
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
          confirmLabel={confirmLabel}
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
      "/ai",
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
    expect(onDone).toHaveBeenCalledExactlyOnceWith("thought");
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
    const { onDone } = renderRun({ confirmLabel: "Replace the old thought" });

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

  it("says what went wrong, and can be run again", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("{}", { status: 429, headers: { "retry-after": "17" } }),
    );
    const { onDone } = renderRun();

    await press("Think");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Try again in 17 seconds",
    );

    await press("Think");
    expect(onDone).toHaveBeenCalledOnce();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
