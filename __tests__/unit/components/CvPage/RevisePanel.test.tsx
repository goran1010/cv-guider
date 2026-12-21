import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AiSettingsStoreContext } from "../../../../src/contextData/AiSettingsStoreContext.ts";
import {
  PROVIDERS,
  sectionEntries,
  type DraftSection,
} from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { memoryAiSettingsStore } from "../../../utils/render.tsx";
import { WorkspaceStoreContext } from "../../../../src/contextData/WorkspaceStoreContext.ts";
import {
  useUpdateDraft,
  useWorkspace,
} from "../../../../src/customHooks/useWorkspace.ts";
import { AiTab } from "../../../../src/components/CvPage/AiTab.tsx";
import { EditTab } from "../../../../src/components/CvPage/EditTab.tsx";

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

function Tabs() {
  const { drafts, profile } = useWorkspace();
  const [draft] = drafts;
  if (!draft) throw new Error("the draft is gone");
  const updateDraft = useUpdateDraft(draft.id);
  const parts = { draft, updateDraft, profile, path: ["drafts", 0] };
  return (
    <>
      <EditTab {...parts} />
      <AiTab
        {...parts}
        draftIndex={0}
        suggestion={undefined}
        onWritten={() => undefined}
      />
    </>
  );
}

async function openPart(
  kind: DraftSection["kind"] = "work",
  title = "Experience",
) {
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
          <Tabs />
        </MemoryRouter>
      </AiSettingsStoreContext>
    </WorkspaceStoreContext>,
  );
  await userEvent.click(
    screen.getByRole("link", { name: `Ask AI to change ${title}` }),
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
  test("shows the revision beside the section, and applies it only when asked", async () => {
    const { section } = await openPart();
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
      "The number 99 doesn't appear in this item in your info",
    );
    expect(review).toHaveTextContent(
      "Builds websites and web apps for small businesses",
    );

    await press("Use this text");

    expect(sectionEntries(section())).toMatchObject(
      SHORTER.section.items.map(({ profileItemId, bullets }) => ({
        id: profileItemId,
        lines: bullets,
      })),
    );
    expect(screen.getByRole("status")).toHaveTextContent("It's on your CV");
  });

  test("goes back to the instruction when the revision is discarded", async () => {
    const { section } = await openPart();
    const before = section();

    await revise();
    await press("Keep mine");

    expect(section()).toEqual(before);
    expect(
      screen.getByRole("textbox", { name: "What should change?" }),
    ).toHaveValue("Make it shorter");
  });

  test("sends the instruction, and only this section", async () => {
    await openPart();

    await revise("Say less about the widget ");

    const body = fetchMock.mock.calls[0]?.[1]?.body as string;
    expect(body).toContain('\\"Say less about the widget\\"');
    expect(body).toContain("work_je000001");
    expect(body).not.toContain("proj_je000001");
  });

  test("goes straight to what should change", async () => {
    await openPart();

    expect(screen.getByRole("combobox", { name: "Which part?" })).toHaveValue(
      "work-0",
    );
    expect(
      screen.getByRole("textbox", { name: "What should change?" }),
    ).toHaveFocus();
  });

  test("waits for an instruction, which a suggestion can give", async () => {
    await openPart();

    expect(
      screen.getByRole("button", { name: "Suggest a change" }),
    ).toBeDisabled();
    await press("Make it shorter");

    expect(
      screen.getByRole("button", { name: "Suggest a change" }),
    ).toBeEnabled();
  });

  test("says beforehand where something new goes", async () => {
    await openPart();

    const panel = within(
      screen.getByRole("group", { name: "Change Experience with AI" }),
    );
    expect(panel.getByText(/only uses what your info says/)).toBeVisible();
    expect(
      panel.getByRole("link", { name: "Work in your info" }),
    ).toHaveAttribute("href", "/profile/work");
  });

  test("says why nothing changed", async () => {
    const { section } = await openPart();
    const current = section();
    if (current.kind !== "work") throw new Error("Not in the fixture");
    replyWith({
      ...SHORTER,
      itemsToChange: [],
      notFollowed: "Your info doesn't say you led a team.",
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
      screen.getByText("Your info doesn't say you led a team."),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Use this text" }),
    ).not.toBeInTheDocument();
  });

  test("warns that applying replaces later edits, and keeps the title", async () => {
    const { section, changeSection } = await openPart();

    await revise();
    changeSection((current) => {
      if (current.kind !== "work" || !current.items[0]) return;
      current.title = "Where I've worked";
      current.items[0].bullets = ["Typed while the AI was busy"];
    });

    expect(screen.getByText(/Using this replaces/)).toBeVisible();
    await press("Use this text");
    expect(section()).toMatchObject({
      title: "Where I've worked",
      items: [{ bullets: SHORTER.section.items[0]?.bullets }],
    });
  });

  test("can't be applied to a section with other entries", async () => {
    const { changeSection } = await openPart();

    await revise();
    changeSection((current) => {
      if (current.kind === "work") current.items = current.items.slice(1);
    });

    expect(screen.getByText(/no longer fits/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Use this text" }),
    ).not.toBeInTheDocument();
  });

  test("revises which skills are shown", async () => {
    const { section } = await openPart("skills", "Skills");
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
    await press("Use this text");

    expect(sectionEntries(section())).toMatchObject([
      { id: "skill_je000001", lines: ["TypeScript"] },
    ]);
  });

  test("isn't offered where there's no wording to change", async () => {
    await openPart();

    expect(
      within(screen.getByRole("combobox", { name: "Which part?" }))
        .getAllByRole("option")
        .map(({ textContent }) => textContent),
    ).toEqual([
      "Headline and summary",
      "Open source and projects",
      "Experience",
      "Volunteering",
      "Skills",
    ]);
    expect(
      screen.queryByRole("link", { name: "Ask AI to change Languages" }),
    ).not.toBeInTheDocument();
  });

  test("keeps a suggestion while another part is open", async () => {
    await openPart();
    const choose = (part: string) =>
      userEvent.selectOptions(
        screen.getByRole("combobox", { name: "Which part?" }),
        part,
      );
    await revise();

    await choose("Skills");
    expect(
      screen.queryByRole("group", { name: /^Suggested change to/ }),
    ).not.toBeInTheDocument();
    await choose("Experience");

    expect(
      screen.getByRole("group", { name: "Suggested change to Experience" }),
    ).toBeInTheDocument();
  });
});
