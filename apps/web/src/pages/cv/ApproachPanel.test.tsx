import { PROVIDERS, type Guideline, type Workspace } from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiSettingsStoreContext } from "../../ai/context.ts";
import { storeWith, workspaceOf } from "../../test/render-with-store.tsx";
import { memoryAiSettingsStore } from "../../test/render.tsx";
import { WorkspaceStoreContext } from "../../workspace/context.ts";
import { useUpdateDraft, useWorkspace } from "../../workspace/hooks.ts";
import { ApproachPanel } from "./ApproachPanel.tsx";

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
const HUMAN_VOICE = guidelineWith(fixture, "Write in a human voice").id;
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
    <ApproachPanel
      draft={draft}
      draftIndex={0}
      updateDraft={useUpdateDraft(draft.id)}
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
  return { approach: () => workspaceOf(store).drafts[0]?.approach, store };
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

describe("ApproachPanel", () => {
  it("saves a proposed approach on the CV", async () => {
    const { approach } = renderPanel();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();

    await press("Propose an approach");

    expect(
      screen.getByText("Open with how you got into code"),
    ).toBeInTheDocument();
    expect(approach()?.recommendations).toMatchObject([
      { text: "Open with how you got into code", decision: "pending" },
      { text: "Put the newest job first", decision: "pending" },
    ]);
  });

  it("shows what each recommendation rests on", async () => {
    renderPanel();
    await press("Propose an approach");

    const opening = itemWith("Open with how you got into code");
    expect(
      opening.getByText("Based on 2 guidelines and what this CV is for"),
    ).toBeInTheDocument();
    const [voice, hobbies] = opening.getAllByRole("listitem", { hidden: true });
    expect(voice).toHaveTextContent(/Write in a human voice/);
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

  it("asks before it replaces an approach", async () => {
    const { approach } = renderPanel();
    await press("Propose an approach");
    replyWith({
      ...PROPOSED,
      recommendations: [recommendation("Start over", { general: true })],
    });

    await press("Propose another approach");
    expect(fetchMock).toHaveBeenCalledOnce();
    await press("Replace this approach");

    expect(approach()?.recommendations).toMatchObject([{ text: "Start over" }]);
  });

  it("warns when there's too much to send on the free plan", () => {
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
      screen.getByRole("button", { name: "Propose an approach" }),
    ).toBeInTheDocument();
  });
});
