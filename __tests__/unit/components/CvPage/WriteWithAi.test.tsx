import { act, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AiSettingsStoreContext } from "../../../../src/contextData/AiSettingsStoreContext.ts";
import {
  PROVIDERS,
  newDraft,
  type CvDraft,
  type Workspace,
} from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { memoryAiSettingsStore } from "../../../utils/render.tsx";
import { WorkspaceStoreContext } from "../../../../src/contextData/WorkspaceStoreContext.ts";
import {
  useUpdateDraft,
  useWorkspace,
} from "../../../../src/customHooks/useWorkspace.ts";
import { WriteWithAi } from "../../../../src/components/CvPage/WriteWithAi.tsx";

const fetchMock = vi.fn<typeof fetch>();
const onWritten = vi.fn();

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
      onWritten={onWritten}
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

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(() => Promise.resolve(reply()));
  vi.stubGlobal("fetch", fetchMock);
  onWritten.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WriteWithAi", () => {
  test("puts what it wrote beside the CV, which stays as it is", async () => {
    const { draft, drafts } = renderPanel();
    const before = draft();

    await press("Write a version");

    expect(onWritten).toHaveBeenCalledOnce();
    expect(drafts()).toHaveLength(1);
    const { suggestion, ...rest } = draft();
    expect(rest).toEqual({ ...before, updatedAt: rest.updatedAt });
    expect(suggestion).toMatchObject({
      headline: "Frontend developer",
      sections: [{ kind: "work", title: "Web work" }],
    });
    expect(suggestion).not.toHaveProperty("summary");
  });

  test("keeps what's typed while the AI is writing", async () => {
    let release: () => void = () => undefined;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            resolve(reply());
          };
        }),
    );
    const { store, draft } = renderPanel(startOver);

    await press("Write a version");
    act(() => {
      store.update((workspace) => ({
        ...workspace,
        drafts: workspace.drafts.map((current) => ({
          ...current,
          summary: "Typed in the meantime",
        })),
      }));
    });
    act(() => {
      release();
    });

    await vi.waitFor(() => {
      expect(draft().suggestion?.headline).toBe("Frontend developer");
    });
    expect(draft().summary).toBe("Typed in the meantime");
  });

  test("asks before a new version takes the place of the one that's waiting", async () => {
    const { draft } = renderPanel(startOver);
    await press("Write a version");
    fetchMock.mockImplementation(() =>
      Promise.resolve(reply({ ...WRITTEN, headline: "Web developer" })),
    );

    await press("Write another version");
    expect(draft().suggestion?.headline).toBe("Frontend developer");
    await press("Yes, write another");

    expect(draft().suggestion?.headline).toBe("Web developer");
  });

  test("shows what the AI went by when it wrote the CV", () => {
    renderPanel(({ drafts: [draft], guidelines }) => {
      const [guideline] = guidelines;
      if (!draft || !guideline) throw new Error("Not in the fixture");
      draft.writtenBy = {
        at: "2026-12-01T10:00:00.000Z",
        recommendations: ["Open with Note Weaver"],
        guidelineIds: [guideline.id],
        requests: [],
      };
    });

    expect(
      screen.getByText(
        /^Written by the AI on .*, going by 1 recommendation and 1 guideline$/,
      ),
    ).toBeInTheDocument();
    const list = (name: string) =>
      screen.getByRole("list", { name, hidden: true });
    expect(list("Recommendations")).toHaveTextContent("Open with Note Weaver");
    expect(list("Guidelines")).toHaveTextContent(/The Odin Project/);
  });

  test("passes on what the job ad asks of applicants, unless the plan does", () => {
    const { approach } =
      fixtureWorkspace("self-taught-developer").drafts[0] ?? {};
    if (!approach) throw new Error("Not in the fixture");
    const { store } = renderPanel((workspace) => {
      startOver(workspace);
      workspace.drafts = workspace.drafts.map((draft) => ({
        ...draft,
        writtenBy: {
          at: "2026-12-01T10:00:00.000Z",
          recommendations: [],
          guidelineIds: [],
          requests: ["The job ad asks for the word Pineapple"],
        },
      }));
    });
    expect(screen.getByText(/the word Pineapple/)).toBeInTheDocument();

    act(() => {
      store.update((workspace) => ({
        ...workspace,
        drafts: workspace.drafts.map((draft) => ({ ...draft, approach })),
      }));
    });
    expect(screen.queryByText(/the word Pineapple/)).not.toBeInTheDocument();
  });

  test("says when the CV is for something else than when it was written", async () => {
    const { store } = renderPanel();
    const note = () => screen.queryByText(/^You've changed/);
    await press("Write a version");
    expect(note()).not.toBeInTheDocument();

    act(() => {
      store.update((workspace) => ({
        ...workspace,
        drafts: workspace.drafts.map((draft) => ({
          ...draft,
          preferences: {
            ...draft.preferences,
            targetRole: "Team lead",
            length: "two-pages",
          },
        })),
      }));
    });

    expect(note()).toHaveTextContent(
      "You've changed the target role and the length since the AI wrote its version. The text stays as it is until you ask for another version.",
    );
  });

  test("does one thing at a time", async () => {
    fetchMock.mockImplementationOnce(() => new Promise(() => undefined));
    renderPanel(startOver);

    await press("Show me a plan first");

    expect(screen.getByRole("status")).toHaveTextContent("Waiting for Groq");
    expect(screen.getAllByRole("button")).toEqual([
      screen.getByRole("button", { name: "Cancel" }),
    ]);
  });

  test("says when it doesn't know what the CV is for", () => {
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

  test("says what it goes by", () => {
    renderPanel(({ drafts }) => {
      const [first] = drafts[0]?.approach?.recommendations ?? [];
      if (!first) throw new Error("Not in the fixture");
      first.decision = "pending";
    });

    expect(
      screen.getByText(
        /from your info, what this CV is for, the 2 recommendations you accepted, and the 15 guidelines that are on\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 recommendation in the plan is still open/),
    ).toBeInTheDocument();
  });
});
