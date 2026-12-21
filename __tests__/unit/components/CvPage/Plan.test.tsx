import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AiSettingsStoreContext } from "../../../../src/contextData/AiSettingsStoreContext.ts";
import {
  PROVIDERS,
  type Guideline,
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

function guidelineWith(
  { guidelines }: Pick<Workspace, "guidelines">,
  start: string,
): Guideline {
  const guideline = guidelines.find(({ text }) => text.startsWith(start));
  if (!guideline) throw new Error(`No guideline "${start}"`);
  return guideline;
}

const fixture = fixtureWorkspace("self-taught-developer");
const HUMAN_VOICE = guidelineWith(fixture, "Write like a person").id;
const NO_HOBBIES = guidelineWith(fixture, "Leave out hobbies").id;

const recommendation = (
  text: string,
  basis: { guidelineIds?: string[]; preferences?: boolean; general?: boolean },
) => ({
  text,
  basis: { guidelineIds: [], preferences: false, general: false, ...basis },
});

const PROPOSED = {
  requestsToApplicants: [],
  conflicts: [],
  recommendations: [
    recommendation("Open with how you got into code", {
      guidelineIds: [HUMAN_VOICE, NO_HOBBIES],
      preferences: true,
    }),
    recommendation("Put the newest job first", { general: true }),
  ],
  missingInfo: [],
};

function replyWith(output: unknown) {
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(output) } }],
        }),
      ),
    ),
  );
}

function Panel() {
  const [draft] = useWorkspace().drafts;
  if (!draft) throw new Error("the draft is gone");
  return (
    <WriteWithAi
      draft={draft}
      draftIndex={0}
      updateDraft={useUpdateDraft(draft.id)}
      onWritten={() => undefined}
    />
  );
}

function renderPanel(change: (workspace: Workspace) => void = () => undefined) {
  const workspace = fixtureWorkspace("self-taught-developer");
  for (const draft of workspace.drafts) delete draft.approach;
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
  const approach = () => workspaceOf(store).drafts[0]?.approach;
  return {
    approach,
    decisions: () =>
      approach()?.recommendations.map(({ decision }) => decision),
  };
}

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

const itemWith = (text: string) => {
  const item = screen.getByText(text).closest("li");
  if (!item) throw new Error(`"${text}" isn't in a list`);
  return within(item);
};

beforeEach(() => {
  fetchMock.mockReset();
  replyWith(PROPOSED);
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a plan", () => {
  test("is saved on the CV", async () => {
    const { approach } = renderPanel();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();

    await press("Show me a plan first");

    expect(
      screen.getByText("Open with how you got into code"),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "The plan" })).toHaveFocus();
    expect(approach()?.recommendations).toMatchObject([
      { text: "Open with how you got into code", decision: "pending" },
      { text: "Put the newest job first", decision: "pending" },
    ]);
  });

  test("says when no guideline is on", () => {
    renderPanel(({ guidelines }) => {
      for (const guideline of guidelines) guideline.enabled = false;
    });

    expect(screen.getByText(/^No guidelines are on/)).toBeInTheDocument();
  });

  test("shows what each recommendation rests on", async () => {
    renderPanel();
    await press("Show me a plan first");

    const opening = itemWith("Open with how you got into code");
    expect(
      opening.getByText("Based on 2 guidelines and what this CV is for"),
    ).toBeInTheDocument();
    const [voice, hobbies] = opening.getAllByRole("listitem", { hidden: true });
    expect(voice).toHaveTextContent(/Write like a person/);
    expect(voice).toHaveTextContent(
      "Joel Spolsky, Getting Your Résumé Read - linked from The Odin Project, Project: Building Your Resume",
    );
    expect(hobbies).toHaveTextContent(/Leave out hobbies.*Your own guideline/);
    expect(
      itemWith("Put the newest job first").getByText(
        "Based on general CV advice",
      ),
    ).toBeInTheDocument();
  });

  describe("deciding", () => {
    // the fixture's approach, with everything still open
    const renderUndecided = () =>
      renderPanel(({ drafts }) => {
        const approach = fixtureWorkspace("self-taught-developer").drafts[0]
          ?.approach;
        if (!drafts[0] || !approach) throw new Error("Not in the fixture");
        for (const entry of approach.recommendations) {
          entry.decision = "pending";
        }
        drafts[0].approach = approach;
      });
    const OPENING =
      "Open with Note Weaver and the open source work, then the agency job";
    const LEAVE_OUT = "Leave out Pocket Ledger, the smallest project";

    test("accepts, rejects and takes it back", async () => {
      const { decisions } = renderUndecided();

      await press(`Accept: ${OPENING}`);
      await press(`Reject: ${LEAVE_OUT}`);
      expect(decisions()).toEqual([
        "accepted",
        "pending",
        "pending",
        "rejected",
      ]);
      expect(
        screen.getByRole("button", { name: `Accept: ${OPENING}` }),
      ).toHaveAttribute("aria-pressed", "true");

      await press(`Accept: ${LEAVE_OUT}`);
      await press(`Accept: ${OPENING}`);
      expect(decisions()).toEqual([
        "pending",
        "pending",
        "pending",
        "accepted",
      ]);
    });

    test("accepts all, or all that's still open", async () => {
      const { decisions } = renderUndecided();
      expect(
        screen.getByRole("button", { name: "Accept all" }),
      ).toBeInTheDocument();

      await press(`Reject: ${LEAVE_OUT}`);
      await press("Accept the rest");

      expect(decisions()).toEqual([
        "accepted",
        "accepted",
        "accepted",
        "rejected",
      ]);
      expect(
        screen.queryByRole("button", { name: /^Accept (all|the rest)$/ }),
      ).not.toBeInTheDocument();
    });

    test("rewords a recommendation, which accepts it", async () => {
      const { approach } = renderUndecided();

      await press(`Edit: ${LEAVE_OUT}`);
      const field = screen.getByRole("textbox", { name: "Recommendation" });
      await userEvent.clear(field);
      await press("Save and accept");
      expect(field).toHaveAccessibleDescription(/Write something/);
      await userEvent.type(field, "Keep Pocket Ledger to one line");
      await press("Save and accept");

      expect(
        screen.getByText("Keep Pocket Ledger to one line"),
      ).toBeInTheDocument();
      expect(approach()?.recommendations[3]).toMatchObject({
        text: LEAVE_OUT,
        userEdit: "Keep Pocket Ledger to one line",
        decision: "accepted",
      });
    });

    test("goes back to the AI's wording", async () => {
      const { approach } = renderUndecided();
      await press(`Edit: ${LEAVE_OUT}`);
      await userEvent.type(
        screen.getByRole("textbox", { name: "Recommendation" }),
        " of mine",
      );
      await press("Save and accept");

      await press(`Edit: ${LEAVE_OUT} of mine`);
      await press("Use the AI's wording");
      await press("Save and accept");

      expect(approach()?.recommendations[3]).not.toHaveProperty("userEdit");
      expect(screen.getByText(LEAVE_OUT)).toBeInTheDocument();
    });
  });

  test("shows where the advice disagrees, and how to settle it", async () => {
    replyWith({
      ...PROPOSED,
      conflicts: [
        {
          guidelines: [
            { id: HUMAN_VOICE, group: "default advice" },
            { id: NO_HOBBIES, group: "written by the person" },
          ],
          description: "One wants your story, the other leaves hobbies out.",
          winner: NO_HOBBIES,
          suggestion: "Tell the story through the work.",
        },
      ],
    });
    renderPanel();
    await press("Show me a plan first");

    const conflicts = within(
      screen.getByRole("group", { name: "Where the advice disagrees" }),
    );
    expect(
      conflicts.getByText(
        "One wants your story, the other leaves hobbies out.",
      ),
    ).toBeInTheDocument();
    expect(conflicts.getByText(/Leave out hobbies/)).toBeInTheDocument();
    expect(
      conflicts.getByText("Tell the story through the work."),
    ).toBeInTheDocument();
    expect(
      conflicts.getByRole("link", { name: "Turn one off" }),
    ).toHaveAttribute("href", "/guidance");
  });

  test("asks what's missing, and leads to the entry it's about", async () => {
    const [job] = fixture.profile.work;
    if (!job) throw new Error("Not in the fixture");
    replyWith({
      ...PROPOSED,
      missingInfo: [
        { profileItemId: job.id, question: "How many people use the widget?" },
        { profileItemId: null, question: "Did you study anything formally?" },
      ],
    });
    renderPanel();
    await press("Show me a plan first");

    expect(
      itemWith("How many people use the widget?").getByRole("link", {
        name: `Add it to ${job.organization}`,
      }),
    ).toHaveAttribute("href", `/profile/work#${job.id}`);
    expect(
      itemWith("Did you study anything formally?").queryByRole("link"),
    ).not.toBeInTheDocument();
  });

  test("keeps a question whose entry is gone", () => {
    renderPanel(({ drafts, profile }) => {
      const approach = fixture.drafts[0]?.approach;
      if (!drafts[0] || !approach) throw new Error("Not in the fixture");
      drafts[0].approach = approach;
      drafts[0].sections = [];
      profile.work = [];
    });

    const question = itemWith(
      "Can any of the 30 client sites be named, or linked from the portfolio?",
    );
    expect(question.queryByRole("link")).not.toBeInTheDocument();
  });

  test("is only replaced after asking", async () => {
    const { approach } = renderPanel();
    await press("Show me a plan first");
    replyWith({
      ...PROPOSED,
      recommendations: [recommendation("Start over", { general: true })],
    });

    await press("Plan it again");
    expect(fetchMock).toHaveBeenCalledOnce();
    await press("Yes, plan it again");

    expect(approach()?.recommendations).toMatchObject([{ text: "Start over" }]);
  });

  test("warns when there's too much to send on the free plan", () => {
    renderPanel(({ guidelines }) => {
      const [first] = guidelines;
      if (!first) throw new Error("Not in the fixture");
      for (let copy = 0; copy < 80; copy++) {
        guidelines.push({
          ...first,
          id: `gl_copy${String(copy).padStart(6, "0")}`,
          text: `${"Say it plainly. ".repeat(20)}${String(copy)}`,
        });
      }
    });

    expect(screen.getByRole("status")).toHaveTextContent(/guidelines/);
    expect(
      screen.getByRole("button", { name: "Show me a plan first" }),
    ).toBeInTheDocument();
  });
});
