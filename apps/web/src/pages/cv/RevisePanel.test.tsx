import { PROVIDERS, sectionEntries, type DraftSection } from "@cv-guider/core";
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
import { SectionCard } from "./SectionCard.tsx";

const fetchMock = vi.fn<typeof fetch>();

const SHORTER = {
  requestsToApplicants: [],
  itemsToChange: ["work_je000001", "work_je000002"],
  notFollowed: null,
  section: {
    kind: "work",
    items: [
      {
        profileItemId: "work_je000001",
        bullets: [
          "Rebuilt the booking widget in React for 99 client sites",
          "Cut the average page weight of client sites from 3.2 MB to 1.1 MB",
        ],
        skillNames: [],
      },
    ],
  },
};

const replyWith = (content: object) => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(content) } }],
        }),
      ),
    ),
  );
};

function Card({ kind }: { kind: DraftSection["kind"] }) {
  const { drafts, profile } = useWorkspace();
  const [draft] = drafts;
  if (!draft) throw new Error("the draft is gone");
  const updateDraft = useUpdateDraft(draft.id);
  const index = draft.sections.findIndex((section) => section.kind === kind);
  return (
    <SectionCard
      draft={draft}
      draftIndex={0}
      index={index}
      updateDraft={updateDraft}
      profile={profile}
      path={["drafts", 0, "sections", index]}
    />
  );
}

function renderCard(kind: DraftSection["kind"] = "work") {
  const store = storeWith(fixtureWorkspace("self-taught-developer"));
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
          <Card kind={kind} />
        </MemoryRouter>
      </AiSettingsStoreContext>
    </WorkspaceStoreContext>,
  );
  const sections = () => workspaceOf(store).drafts[0]?.sections ?? [];
  return {
    section: () => {
      const found = sections().find((section) => section.kind === kind);
      if (!found) throw new Error("the section is gone");
      return found;
    },
    changeSection: (change: (section: DraftSection) => void) => {
      act(() => {
        store.update((workspace) => {
          const changed = structuredClone(workspace);
          const found = changed.drafts[0]?.sections.find(
            (section) => section.kind === kind,
          );
          if (found) change(found);
          return changed;
        });
      });
    },
  };
}

const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }));

async function revise(instruction = "Make it shorter") {
  await press(/^Change with AI/);
  await userEvent.type(
    screen.getByRole("textbox", { name: "What should change?" }),
    instruction,
  );
  await press("Suggest a change");
}

beforeEach(() => {
  fetchMock.mockReset();
  replyWith(SHORTER);
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("RevisePanel", () => {
  it("shows the revision beside the section, and applies it only when asked", async () => {
    const { section } = renderCard();
    const before = section();

    await revise();

    expect(section()).toEqual(before);
    const review = screen.getByRole("group", { name: /^Suggested change to/ });
    expect(
      within(within(review).getByRole("list", { name: "Now" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(3);
    expect(review).toHaveTextContent("Left out: Hilltop Outdoor Supply");
    expect(review).toHaveTextContent(
      "The number 99 doesn't appear in this item in the profile",
    );
    expect(review).toHaveTextContent(
      "Builds websites and web apps for small businesses",
    );

    await press("Apply");

    expect(sectionEntries(section())).toMatchObject(
      SHORTER.section.items.map(({ profileItemId, bullets }) => ({
        id: profileItemId,
        lines: bullets,
      })),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Applied");
  });

  it("goes back to the instruction when the revision is discarded", async () => {
    const { section } = renderCard();
    const before = section();

    await revise();
    await press("Discard");

    expect(section()).toEqual(before);
    expect(
      screen.getByRole("textbox", { name: "What should change?" }),
    ).toHaveValue("Make it shorter");
  });

  it("sends the instruction, and only this section", async () => {
    renderCard();

    await revise("Say less about the widget ");

    const body = fetchMock.mock.calls[0]?.[1]?.body as string;
    expect(body).toContain('\\"Say less about the widget\\"');
    expect(body).toContain("work_je000001");
    expect(body).not.toContain("proj_je000001");
  });

  it("waits for an instruction, which a suggestion can give", async () => {
    renderCard();

    await press(/^Change with AI/);
    expect(
      screen.getByRole("button", { name: "Suggest a change" }),
    ).toBeDisabled();
    await press("Make it shorter");

    expect(
      screen.getByRole("button", { name: "Suggest a change" }),
    ).toBeEnabled();
  });

  it("says beforehand where something new goes", async () => {
    renderCard();

    await press(/^Change with AI/);

    const panel = within(
      screen.getByRole("group", { name: "Change Experience with AI" }),
    );
    expect(panel.getByText(/only uses what your profile says/)).toBeVisible();
    expect(
      panel.getByRole("link", { name: "Work in your profile" }),
    ).toHaveAttribute("href", "/profile/work");
  });

  it("says why nothing changed", async () => {
    const { section } = renderCard();
    const current = section();
    if (current.kind !== "work") throw new Error("Not in the fixture");
    replyWith({
      ...SHORTER,
      itemsToChange: [],
      notFollowed: "Your profile doesn't say you led a team.",
      section: {
        kind: "work",
        items: current.items.map(({ profileItemId, bullets }) => ({
          profileItemId,
          bullets,
          skillNames: [],
        })),
      },
    });

    await revise("Say I led a team");

    expect(
      screen.getByText("Your profile doesn't say you led a team."),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Apply" }),
    ).not.toBeInTheDocument();
  });

  it("warns that applying replaces later edits, and keeps the title", async () => {
    const { section, changeSection } = renderCard();

    await revise();
    changeSection((current) => {
      if (current.kind !== "work" || !current.items[0]) return;
      current.title = "Where I've worked";
      current.items[0].bullets = ["Typed while the AI was busy"];
    });

    expect(screen.getByText(/Applying this replaces/)).toBeVisible();
    await press("Apply");
    expect(section()).toMatchObject({
      title: "Where I've worked",
      items: [{ bullets: SHORTER.section.items[0]?.bullets }],
    });
  });

  it("can't be applied to a section with other entries", async () => {
    const { changeSection } = renderCard();

    await revise();
    changeSection((current) => {
      if (current.kind === "work") current.items = current.items.slice(1);
    });

    expect(screen.getByText(/no longer fits/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Apply" }),
    ).not.toBeInTheDocument();
  });

  it("revises which skills are shown", async () => {
    const { section } = renderCard("skills");
    replyWith({
      ...SHORTER,
      itemsToChange: ["skill_je000001"],
      section: {
        kind: "skills",
        items: [
          {
            profileItemId: "skill_je000001",
            bullets: [],
            skillNames: ["TypeScript"],
          },
        ],
      },
    });

    await revise();
    await press("Apply");

    expect(sectionEntries(section())).toMatchObject([
      { id: "skill_je000001", lines: ["TypeScript"] },
    ]);
  });

  it.each(["languages", "certificates"] as const)(
    "isn't offered for %s, where there's no wording to change",
    (kind) => {
      renderCard(kind);
      expect(
        screen.queryByRole("button", { name: /^Change with AI/ }),
      ).not.toBeInTheDocument();
    },
  );
});
