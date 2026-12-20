import {
  PROVIDERS,
  newDraft,
  type CvDraft,
  type Workspace,
} from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { act, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiSettingsStoreContext } from "../../ai/context.ts";
import { storeWith, workspaceOf } from "../../test/render-with-store.tsx";
import { memoryAiSettingsStore } from "../../test/render.tsx";
import { WorkspaceStoreContext } from "../../workspace/context.ts";
import { useUpdateDraft, useWorkspace } from "../../workspace/hooks.ts";
import { WriteWithAi } from "./WriteWithAi.tsx";

const fetchMock = vi.fn<typeof fetch>();

const WRITTEN = {
  requestsToApplicants: [],
  sections: [
    {
      kind: "work",
      title: "Web work",
      items: [
        {
          profileItemId: "work_je000001",
          bullets: ["Rebuilt the booking widget in React"],
          skillNames: [],
        },
      ],
    },
  ],
  headline: "Frontend developer",
  summary: null,
};

const reply = (written: object = WRITTEN) =>
  new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(written) } }],
    }),
  );

function Panel() {
  const [draft] = useWorkspace().drafts;
  if (!draft) throw new Error("the draft is gone");
  return (
    <WriteWithAi
      draft={draft}
      draftIndex={0}
      updateDraft={useUpdateDraft(draft.id)}
    />
  );
}

function renderPanel(change: (workspace: Workspace) => void = () => undefined) {
  const workspace = fixtureWorkspace("self-taught-developer");
  change(workspace);
  const store = storeWith(workspace);
  const aiSettingsStore = memoryAiSettingsStore();
  aiSettingsStore.save({
    provider: "groq",
    apiKey: "gsk_test1234",
    model: PROVIDERS.groq.defaultModel,
    remember: false,
  });
  render(
    <WorkspaceStoreContext value={store}>
      <AiSettingsStoreContext value={aiSettingsStore}>
        <MemoryRouter>
          <Panel />
        </MemoryRouter>
      </AiSettingsStoreContext>
    </WorkspaceStoreContext>,
  );
  const drafts = () => workspaceOf(store).drafts;
  return {
    store,
    drafts,
    draft: (): CvDraft => {
      const [draft] = drafts();
      if (!draft) throw new Error("the draft is gone");
      return draft;
    },
  };
}

const startOver = (workspace: Workspace) => {
  workspace.drafts = [newDraft(workspace.profile, { name: "Frontend roles" })];
};

const summary = () => {
  const found = screen
    .getByRole("heading", { name: "Write with AI" })
    .closest("summary");
  if (!found) throw new Error("the box has no summary");
  return found;
};
const box = () => {
  const found = summary().closest("details");
  if (!found) throw new Error("the box is gone");
  return found;
};

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(() => Promise.resolve(reply()));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WriteWithAi", () => {
  it("fills a new CV without asking first", async () => {
    const { draft, drafts } = renderPanel(startOver);
    const before = draft();

    await press("Write the whole CV");

    expect(drafts()).toHaveLength(1);
    expect(draft()).toMatchObject({
      id: before.id,
      name: "Frontend roles",
      createdAt: before.createdAt,
      headline: "Frontend developer",
      sections: [{ kind: "work", title: "Web work" }],
    });
    expect(draft()).not.toHaveProperty("summary");
  });

  it("leaves the name, preferences, approach and photo choice alone", async () => {
    const { draft } = renderPanel(({ drafts }) => {
      if (drafts[0]) drafts[0].hidePhoto = true;
    });
    const { name, preferences, approach } = draft();

    await press("Write the whole CV");
    expect(fetchMock).not.toHaveBeenCalled();
    await press("Write over it");

    expect(draft()).toMatchObject({
      name,
      preferences,
      approach,
      hidePhoto: true,
      headline: "Frontend developer",
    });
    expect(draft()).not.toHaveProperty("summary");
  });

  it("can keep a copy of what it writes over", async () => {
    const { draft, drafts } = renderPanel();
    const before = draft();

    await press("Write the whole CV");
    await press("Keep a copy, then write over it");

    const [written, copy] = drafts();
    expect(written).toMatchObject({ id: before.id, sections: [{}] });
    expect(copy).toMatchObject({
      name: `${before.name} (copy)`,
      summary: before.summary,
      sections: before.sections,
    });
    expect(
      screen.getByRole("link", { name: `${before.name} (copy)` }),
    ).toHaveAttribute("href", `/cvs/${copy?.id ?? ""}`);
  });

  it("keeps a copy when the CV was edited while the AI was writing", async () => {
    let release: () => void = () => undefined;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            resolve(reply());
          };
        }),
    );
    const { store, drafts } = renderPanel(startOver);

    await press("Write the whole CV");
    act(() => {
      store.update((workspace) => ({
        ...workspace,
        drafts: workspace.drafts.map((draft) => ({
          ...draft,
          summary: "Typed in the meantime",
        })),
      }));
    });
    await act(() => {
      release();
      return Promise.resolve();
    });

    expect(await screen.findByText(/What was here is kept as/)).toBeVisible();
    expect(drafts().map(({ summary }) => summary)).toEqual([
      undefined,
      "Typed in the meantime",
    ]);
  });

  it("keeps a record of what the AI went by", async () => {
    const { draft } = renderPanel();
    await press("Write the whole CV");
    await press("Write over it");

    expect(
      screen.getByText(
        "When it wrote this CV, it went by 3 recommendations and 15 guidelines",
      ),
    ).toBeInTheDocument();
    const list = (name: string) =>
      screen.getByRole("list", { name, hidden: true });
    expect(list("Recommendations")).toHaveTextContent(/Open with Note Weaver/);
    expect(list("Guidelines")).toHaveTextContent(
      /Keep the CV to one pageThe Odin Project/,
    );
    expect(draft().writtenBy?.recommendations).toHaveLength(3);
  });

  it("passes on what the job ad asks of applicants, unless the approach does", async () => {
    const asking = {
      ...WRITTEN,
      requestsToApplicants: [
        { request: "Start with the word Pineapple", exactWords: "Pineapple" },
      ],
    };
    fetchMock.mockImplementation(() => Promise.resolve(reply(asking)));
    const { store } = renderPanel(startOver);

    await press("Write the whole CV");
    expect(
      screen.getByText(/asks applicants: "Start with the word Pineapple"/),
    ).toBeInTheDocument();

    act(() => {
      store.update((workspace) => {
        const { approach } =
          fixtureWorkspace("self-taught-developer").drafts[0] ?? {};
        if (!approach) throw new Error("Not in the fixture");
        return {
          ...workspace,
          drafts: workspace.drafts.map((draft) => ({ ...draft, approach })),
        };
      });
    });
    expect(screen.queryByText(/asks applicants/)).not.toBeInTheDocument();
  });

  it("closes to one line once the CV is written, and keeps the keyboard's place", async () => {
    renderPanel(startOver);
    expect(box()).toHaveAttribute("open");

    await press("Write the whole CV");

    expect(box()).not.toHaveAttribute("open");
    expect(summary()).toHaveFocus();
    expect(summary()).toHaveTextContent("Written on");
    expect(screen.getByRole("status")).toHaveTextContent(
      "The AI has written this CV.",
    );
  });

  it.each<[string, boolean, (workspace: Workspace) => void]>([
    ["a new CV", true, startOver],
    ["a CV with a plan", true, () => undefined],
    [
      "a CV the AI has written",
      false,
      ({ drafts: [draft] }) => {
        if (!draft) return;
        draft.writtenBy = {
          at: "2026-12-20T08:00:00.000Z",
          recommendations: [],
          guidelineIds: [],
          requests: [],
        };
      },
    ],
    [
      "a CV written by hand",
      false,
      ({ drafts: [draft] }) => {
        delete draft?.approach;
      },
    ],
  ])("starts for %s with open: %s", (_, isOpen, change) => {
    renderPanel(change);

    expect(box().hasAttribute("open")).toBe(isOpen);
  });

  it("does one thing at a time", async () => {
    fetchMock.mockImplementationOnce(() => new Promise(() => undefined));
    renderPanel(startOver);

    await press("Plan it first");

    expect(screen.getByRole("status")).toHaveTextContent("Waiting for Groq");
    expect(screen.getAllByRole("button")).toEqual([
      screen.getByRole("button", { name: "Cancel" }),
    ]);
  });

  it("says when it doesn't know what the CV is for", () => {
    const { store } = renderPanel(startOver);
    expect(screen.getByText(/no target role or job description/)).toBeVisible();

    act(() => {
      store.update((workspace) => ({
        ...workspace,
        drafts: workspace.drafts.map((draft) => ({
          ...draft,
          preferences: { ...draft.preferences, targetRole: "Web developer" },
        })),
      }));
    });

    expect(
      screen.queryByText(/no target role or job description/),
    ).not.toBeInTheDocument();
  });

  it("says what it goes by", () => {
    renderPanel(({ drafts }) => {
      const [first] = drafts[0]?.approach?.recommendations ?? [];
      if (!first) throw new Error("Not in the fixture");
      first.decision = "pending";
    });

    expect(
      screen.getByText(
        /from your profile, what this CV is for, the 2 recommendations you accepted, and the 15 guidelines that are on\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 recommendation in the plan is still open/),
    ).toBeInTheDocument();
  });
});
