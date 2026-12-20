import { PROVIDERS, type CvDraft, type CvIntro } from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiSettingsStoreContext } from "../../ai/context.ts";
import { storeWith, workspaceOf } from "../../test/render-with-store.tsx";
import { memoryAiSettingsStore } from "../../test/render.tsx";
import { WorkspaceStoreContext } from "../../workspace/context.ts";
import { useUpdateDraft, useWorkspace } from "../../workspace/hooks.ts";
import { HeadlineAndSummary } from "./HeadlineAndSummary.tsx";

const fetchMock = vi.fn<typeof fetch>();

const SHORTER = {
  requestsToApplicants: [],
  textsToChange: ["headline", "summary"],
  notFollowed: null,
  headline: "Computer science graduate",
  summary: "Taught Python to 99 students.",
};

const replyWith = (change: object = {}) => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      Response.json({
        choices: [
          {
            message: { content: JSON.stringify({ ...SHORTER, ...change }) },
          },
        ],
      }),
    ),
  );
};

function Card() {
  const { drafts, profile } = useWorkspace();
  const [draft] = drafts;
  if (!draft) throw new Error("the draft is gone");
  return (
    <HeadlineAndSummary
      draft={draft}
      draftIndex={0}
      updateDraft={useUpdateDraft(draft.id)}
      profile={profile}
      path={["drafts", 0]}
    />
  );
}

function renderCard(intro?: CvIntro) {
  const workspace = fixtureWorkspace("graduate");
  workspace.drafts = workspace.drafts.map(
    ({ headline, summary, ...draft }): CvDraft => ({
      ...draft,
      ...(intro ?? {
        ...(headline === undefined ? {} : { headline }),
        ...(summary === undefined ? {} : { summary }),
      }),
    }),
  );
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
          <Card />
        </MemoryRouter>
      </AiSettingsStoreContext>
    </WorkspaceStoreContext>,
  );
  const draft = () => {
    const [current] = workspaceOf(store).drafts;
    if (!current) throw new Error("the draft is gone");
    return current;
  };
  return {
    draft,
    edit: (change: CvIntro) => {
      act(() => {
        store.update((current) => ({
          ...current,
          drafts: current.drafts.map((entry) => ({ ...entry, ...change })),
        }));
      });
    },
  };
}

const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }));

async function ask(instruction: string) {
  await press("Change with AI: Headline and summary");
  await press(instruction);
  await press("Suggest a change");
}

const review = () =>
  screen.getByRole("group", {
    name: "Suggested change to Headline and summary",
  });

beforeEach(() => {
  fetchMock.mockReset();
  replyWith();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ReviseIntro", () => {
  it("shows both texts beside what's there, and applies them only when asked", async () => {
    const { draft } = renderCard();
    const before = draft();

    await ask("Make it shorter");

    expect(draft()).toEqual(before);
    const [headline, summary] = within(review()).getAllByRole("listitem");
    expect(headline).toHaveTextContent(
      `HeadlineNow${before.headline ?? ""}SuggestedComputer science graduate`,
    );
    expect(summary).toHaveTextContent(
      "The number 99 doesn't appear anywhere in the profile",
    );

    await press("Apply");

    expect(draft()).toMatchObject({
      headline: SHORTER.headline,
      summary: SHORTER.summary,
      sections: before.sections,
    });
    expect(screen.getByRole("status")).toHaveTextContent("Applied");
  });

  it("writes them where there are none, with the instruction filled in", async () => {
    const { draft } = renderCard({});

    await press("Write these with AI: Headline and summary");
    expect(
      screen.getByRole("textbox", { name: "What should the AI write?" }),
    ).toHaveValue("Write a headline and a summary");
    await press("Suggest a change");
    await press("Apply");

    expect(draft()).toMatchObject({
      headline: SHORTER.headline,
      summary: SHORTER.summary,
    });
    expect(
      screen.getByRole("button", { name: /^Change with AI/ }),
    ).toHaveFocus();
  });

  it("suggests writing the one that's missing", async () => {
    renderCard({ headline: "Graduate" });

    await press(/^Change with AI/);

    expect(
      screen.getByRole("button", { name: "Write a summary" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Write a headline" }),
    ).not.toBeInTheDocument();
  });

  it("only touches the text that changes", async () => {
    const { draft, edit } = renderCard();
    replyWith({ textsToChange: ["summary"] });

    await ask("Make it shorter");
    expect(within(review()).getAllByText("Suggested")).toHaveLength(1);
    edit({ headline: "Typed while the AI was busy" });

    expect(screen.queryByText(/Applying this replaces/)).toBe(null);
    await press("Apply");
    expect(draft()).toMatchObject({
      headline: "Typed while the AI was busy",
      summary: SHORTER.summary,
    });
  });

  it("warns that applying replaces later edits", async () => {
    const { edit } = renderCard();

    await ask("Make it shorter");
    edit({ summary: "Typed while the AI was busy" });

    expect(screen.getByText(/Applying this replaces/)).toBeVisible();
  });

  it("takes a text out when that's what was asked", async () => {
    const { draft } = renderCard();
    replyWith({ textsToChange: ["summary"], summary: null });

    await ask("Make it shorter");
    expect(review()).toHaveTextContent("SuggestedNothing");
    await press("Apply");

    expect(draft()).not.toHaveProperty("summary");
    expect(draft()).toHaveProperty("headline");
  });

  it("says why nothing changed, and where facts go", async () => {
    renderCard();
    replyWith({
      textsToChange: [],
      notFollowed: "Your profile doesn't say you led a team.",
    });

    await ask("Use plainer words");

    expect(
      screen.getByText("Your profile doesn't say you led a team."),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Notes in your profile" }),
    ).toHaveAttribute("href", "/profile/notes");
    expect(
      screen.queryByRole("button", { name: "Apply" }),
    ).not.toBeInTheDocument();
  });
});
