import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  cvToJson,
  cvToMarkdown,
  cvToText,
  mergeCv,
  newDraft,
  type CvContent,
  type CvDraft,
} from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { SAMPLE_PHOTO } from "../../../../src/core/testing/samples.ts";
import { renderCvPdf } from "../../../../src/components/CvPdf/utils/render.tsx";
import { renderCvDocx } from "../../../../src/components/CvDocx/cvDocx.ts";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { renderApp } from "../../../utils/render.tsx";

// a stand-in PDF that holds the CV it was made from
vi.mock("../../../../src/components/CvPdf/utils/render.tsx", async () => {
  const { cvToJson } = await import("../../../../src/core/index.ts");
  return {
    renderCvPdf: vi.fn((cv: Parameters<typeof cvToJson>[0]) =>
      Promise.resolve(new Blob([cvToJson(cv)], { type: "application/pdf" })),
    ),
  };
});

// the real Word file, watched
vi.mock(
  "../../../../src/components/CvDocx/cvDocx.ts",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../../../src/components/CvDocx/cvDocx.ts")
      >();
    return { ...actual, renderCvDocx: vi.fn(actual.renderCvDocx) };
  },
);

beforeEach(() => {
  vi.mocked(renderCvPdf).mockReset();
  vi.mocked(renderCvDocx).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const SUPPORT_JOB = "Customer support specialist, Hilltop Outdoor Supply";
const FRONTEND_JOB = "Frontend developer, Maple Street Digital";

// opens on the default preview, PDF, unless asked for the text
function openCv({
  view,
  photo,
  tab,
  suggestion,
}: {
  view?: "Plain text";
  photo?: string;
  tab?: string;
  suggestion?: CvContent;
} = {}) {
  const workspace = fixtureWorkspace("self-taught-developer");
  if (photo !== undefined) workspace.profile.basics.photo = photo;
  const draft: CvDraft = {
    ...newDraft(workspace.profile, { name: "Frontend roles" }),
    ...(suggestion === undefined ? {} : { suggestion }),
  };
  workspace.drafts = [draft];
  const rendered = renderApp({
    path: `/cvs/${draft.id}${tab === undefined ? "" : `?tab=${tab}`}`,
    store: storeWith(workspace),
  });
  if (view !== undefined) {
    fireEvent.click(screen.getByRole("radio", { name: view }));
  }
  return {
    ...rendered,
    profile: workspace.profile,
    draft: (): CvDraft => {
      const [saved] = workspaceOf(rendered.store).drafts;
      if (!saved) throw new Error("the draft is gone");
      return saved;
    },
    preview: () =>
      within(screen.getByRole("complementary", { name: /^Preview/ })).getByText(
        /./,
        { selector: "pre" },
      ).textContent,
    section: (name: string) => screen.getByRole("region", { name }),
  };
}

describe("CvPage", () => {
  test("says so when the CV doesn't exist", () => {
    renderApp({ path: "/cvs/draft_missing0", store: storeWith() });

    expect(
      screen.getByRole("heading", { level: 1, name: "CV not found" }),
    ).toBeInTheDocument();
  });

  test("starts afresh when another CV is opened from it", async () => {
    const workspace = fixtureWorkspace("self-taught-developer");
    const [first, second] = ["First", "Second"].map((name) =>
      newDraft(workspace.profile, { name }),
    );
    if (!first || !second) throw new Error("expected two drafts");
    workspace.drafts = [first, second];
    const { router } = renderApp({
      path: `/cvs/${first.id}`,
      store: storeWith(workspace),
    });
    const firstJob = () =>
      screen.getByRole("button", { name: /^Frontend developer, Maple/ });
    await userEvent.click(firstJob());
    expect(firstJob()).toHaveAttribute("aria-expanded", "true");

    await act(() => router.navigate(`/cvs/${second.id}`));

    expect(firstJob()).toHaveAttribute("aria-expanded", "false");
  });

  const tab = (name: string | RegExp) => screen.getByRole("tab", { name });
  const onAPhone = () =>
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    } as unknown as MediaQueryList);

  describe("a version from the AI", () => {
    const FROM_AI: CvContent = {
      writtenBy: {
        at: "2026-12-01T10:00:00.000Z",
        recommendations: [],
        guidelineIds: [],
        requests: ['The job ad asks for the word "Pineapple"'],
      },
      headline: "Written by the AI",
      sections: [
        {
          kind: "work",
          items: [
            {
              profileItemId: "work_je000001",
              bullets: ["Rebuilt the booking widget in React"],
            },
          ],
        },
      ],
    };
    const press = (name: string) =>
      userEvent.click(screen.getByRole("button", { name }));
    const pick = (name: string) =>
      userEvent.click(screen.getByRole("radio", { name }));
    const open = (tabName = "ai") =>
      openCv({ view: "Plain text", tab: tabName, suggestion: FROM_AI });

    test("shows in the preview, beside the CV as it is", async () => {
      const { preview, draft } = open();
      expect(preview()).toContain("Written by the AI");
      expect(
        screen.queryByRole("group", { name: "Download" }),
      ).not.toBeInTheDocument();

      await pick("Your CV");

      expect(preview()).not.toContain("Written by the AI");
      expect(
        screen.getByRole("group", { name: "Download" }),
      ).toBeInTheDocument();
      expect(draft().suggestion).toEqual(FROM_AI);
    });

    test("passes on what the job ad asks for", () => {
      open();
      expect(screen.getByText(/the word "Pineapple"/)).toBeInTheDocument();
    });

    test("is out of the way while the CV is edited by hand", async () => {
      const { preview } = open("edit");
      expect(preview()).not.toContain("Written by the AI");
      expect(tab(/^AI assistant/)).toHaveAccessibleName(
        "AI assistant, a suggestion is waiting",
      );

      await pick("The AI's version");

      expect(preview()).toContain("Written by the AI");
      expect(
        screen.getByRole("button", { name: "Use this version" }),
      ).toBeInTheDocument();
    });

    test("becomes the CV, and goes on to editing it", async () => {
      const { draft, preview, store } = open();

      await press("Use this version");

      expect(draft()).toMatchObject({
        name: "Frontend roles",
        headline: "Written by the AI",
      });
      expect(draft()).not.toHaveProperty("suggestion");
      expect(workspaceOf(store).drafts).toHaveLength(1);
      expect(tab("Edit")).toHaveAttribute("aria-selected", "true");
      expect(preview()).toContain("Written by the AI");
      const notice = screen.getByText(/This is the AI's version now/);
      expect(notice.closest("[tabindex]")).toHaveFocus();
    });

    test("leaves what was there under its own name", async () => {
      const { store } = open("edit");
      await userEvent.type(
        screen.getByRole("textbox", { name: /^Headline/ }),
        "Typed by hand",
      );
      await userEvent.click(tab(/^AI assistant/));

      await press("Use this version");

      const [, earlier] = workspaceOf(store).drafts;
      expect(earlier).toMatchObject({
        name: "Frontend roles (earlier version)",
        headline: "Typed by hand",
      });
      expect(
        screen.getByRole("link", { name: "Frontend roles (earlier version)" }),
      ).toHaveAttribute("href", `/cvs/${earlier?.id ?? ""}`);
    });

    test("goes when the person keeps their own", async () => {
      const { draft, preview } = open();

      await press("Keep mine");

      expect(draft()).not.toHaveProperty("suggestion");
      expect(draft()).not.toHaveProperty("headline");
      expect(preview()).not.toContain("Written by the AI");
      expect(
        screen.queryByRole("radio", { name: "The AI's version" }),
      ).not.toBeInTheDocument();
      expect(tab("AI assistant")).toHaveFocus();
    });

    test("can be decided on from the preview on a phone", async () => {
      onAPhone();
      const { draft } = openCv({ tab: "ai", suggestion: FROM_AI });

      await press("See it");
      expect(tab("Preview")).toHaveAttribute("aria-selected", "true");
      await press("Use this version");

      expect(draft().headline).toBe("Written by the AI");
      expect(tab("Edit")).toHaveAttribute("aria-selected", "true");
    });
  });

  describe("its tabs", () => {
    test("keep editing by hand and the AI apart, with the preview beside both", async () => {
      openCv();
      const headings = () =>
        screen
          .getAllByRole("heading", { level: 2 })
          .map(({ textContent }) => textContent);
      expect(headings()).toEqual(["Edit by hand", "Download", "Preview"]);
      expect(
        screen.queryByRole("link", { name: "Set up AI" }),
      ).not.toBeInTheDocument();

      await userEvent.click(tab("AI assistant"));

      expect(screen.getByRole("tabpanel")).toHaveAccessibleName("AI assistant");
      expect(screen.getAllByRole("link", { name: "Set up AI" })).toHaveLength(
        1,
      );
      expect(
        screen.queryByRole("heading", { name: "Edit by hand" }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("complementary", { name: "Preview" }),
      ).toBeInTheDocument();
    });

    test("are reached with the arrow keys", async () => {
      openCv();
      act(() => {
        tab("Edit").focus();
      });

      await userEvent.keyboard("{ArrowRight}");
      expect(tab("AI assistant")).toHaveFocus();
      expect(tab("AI assistant")).toHaveAttribute("aria-selected", "true");

      await userEvent.keyboard("{ArrowRight}");
      expect(tab("Edit")).toHaveFocus();
    });

    test("are in the address without filling up the history", async () => {
      const { router } = openCv();

      await userEvent.click(tab("AI assistant"));

      expect(router.state.location.search).toBe("?tab=ai");
      expect(router.state.historyAction).toBe("REPLACE");
    });

    test("keep what's open in them", async () => {
      openCv();
      const job = () =>
        screen.getByRole("button", { name: /^Frontend developer, Maple/ });
      await userEvent.click(job());

      await userEvent.click(tab("AI assistant"));
      await userEvent.click(tab("Edit"));

      expect(job()).toHaveAttribute("aria-expanded", "true");
    });

    test("have the preview as a third one on a phone", async () => {
      onAPhone();
      openCv();
      expect(
        screen.queryByRole("heading", { name: "Preview" }),
      ).not.toBeInTheDocument();

      await userEvent.click(tab("Preview"));

      expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Preview");
      expect(
        screen.getByRole("heading", { name: "Preview" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Edit by hand" }),
      ).not.toBeInTheDocument();
    });
  });

  test("leads to an entry's facts in the profile, and back", async () => {
    const { profile, router, draft } = openCv();
    await userEvent.click(
      screen.getByRole("button", { name: /^Frontend developer, Maple/ }),
    );

    await userEvent.click(
      screen.getByRole("link", {
        name: "Edit Frontend developer in your info",
      }),
    );
    expect(router.state.location).toMatchObject({
      pathname: "/profile/work",
      hash: `#${profile.work[0]?.id ?? ""}`,
    });

    await userEvent.click(screen.getByRole("link", { name: /^Skills/ }));
    const [atTheTop, atTheEnd] = screen.getAllByRole("link", {
      name: "Back to Frontend roles",
    });
    if (!atTheTop || !atTheEnd) throw new Error("expected two ways back");
    expect(atTheEnd).toHaveAttribute("href", atTheTop.getAttribute("href"));
    await userEvent.click(atTheTop);
    expect(router.state.location.pathname).toBe(`/cvs/${draft().id}`);
    expect(
      screen.queryByRole("link", { name: /^Back to/ }),
    ).not.toBeInTheDocument();
  });

  test("leads to the key setup and back", async () => {
    const { router, draft } = openCv({ tab: "ai" });

    await userEvent.click(screen.getByRole("link", { name: "Set up AI" }));
    expect(router.state.location.pathname).toBe("/settings");
    await userEvent.click(
      screen.getByRole("link", { name: "Back to Frontend roles" }),
    );

    expect(router.state.location).toMatchObject({
      pathname: `/cvs/${draft().id}`,
      search: "?tab=ai",
    });
  });

  describe("checking the texts", () => {
    test("marks a number the profile doesn't have, until it's fixed", async () => {
      openCv({ view: "Plain text" });
      await userEvent.click(
        screen.getByRole("button", { name: /^Frontend developer, Maple/ }),
      );
      expect(screen.queryByText(/to check/)).not.toBeInTheDocument();
      const bullet = screen.getByRole("textbox", { name: "Bullet 1" });
      const original = (bullet as HTMLTextAreaElement).value;

      await userEvent.clear(bullet);
      await userEvent.type(bullet, "Significantly sped up 75 sites");

      expect(bullet).toHaveAccessibleDescription(
        /The number 75 doesn't appear in this item.*"significantly" isn't in your info/,
      );
      expect(bullet).toBeValid();
      expect(screen.getByText("2 to check")).toBeInTheDocument();
      expect(
        screen.getByText(/^2 things to check before you send it/),
      ).toBeInTheDocument();

      await userEvent.clear(bullet);
      await userEvent.type(bullet, original);

      expect(bullet).not.toHaveAccessibleDescription();
      expect(screen.queryByText(/to check/)).not.toBeInTheDocument();
    });

    test("says where a number in the summary comes from", async () => {
      openCv({ view: "Plain text" });
      const summary = screen.getByLabelText("Summary (optional)");

      await userEvent.type(summary, "Handled 60 chats a day, then 987.");

      expect(summary).toHaveAccessibleDescription(
        /60 is in Hilltop Outdoor Supply/,
      );
      expect(summary).toHaveAccessibleDescription(
        /The number 987 doesn't appear anywhere in your info/,
      );
    });
  });

  test("names the CV and writes its headline and summary", async () => {
    const { draft, preview } = openCv({ view: "Plain text" });
    const headline = screen.getByLabelText("Headline (optional)");
    expect(headline).toHaveAttribute(
      "placeholder",
      "Self-taught frontend developer",
    );
    expect(preview()).toContain("Self-taught frontend developer");

    const name = screen.getByLabelText("Name of this CV");
    await userEvent.clear(name);
    await userEvent.type(name, "Agency roles");
    await userEvent.type(headline, "Frontend developer for agencies");
    await userEvent.type(
      screen.getByLabelText("Summary (optional)"),
      "Builds accessible sites.",
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Agency roles" }),
    ).toBeInTheDocument();
    expect(draft()).toMatchObject({
      name: "Agency roles",
      headline: "Frontend developer for agencies",
      summary: "Builds accessible sites.",
    });
    expect(preview()).toContain("Frontend developer for agencies");
    expect(preview()).toContain("Builds accessible sites.");
    expect(preview()).not.toContain("Agency roles");

    await userEvent.clear(headline);

    expect(draft()).not.toHaveProperty("headline");
    expect(preview()).toContain("Self-taught frontend developer");
  });

  test("leaves a job out and puts it back with its highlights", async () => {
    const { draft, preview, section, profile } = openCv({ view: "Plain text" });
    const experience = section("Experience");

    await userEvent.click(
      within(experience).getByRole("button", {
        name: `Leave out ${SUPPORT_JOB}`,
      }),
    );

    const work = () => draft().sections.find(({ kind }) => kind === "work");
    expect(work()).toMatchObject({
      items: [{ profileItemId: profile.work[0]?.id }],
    });
    expect(preview()).not.toContain("Hilltop");

    await userEvent.click(
      within(experience).getByRole("button", {
        name: `Put back ${SUPPORT_JOB}`,
      }),
    );

    expect(work()).toMatchObject({
      items: [
        { profileItemId: profile.work[0]?.id },
        {
          profileItemId: profile.work[1]?.id,
          bullets: profile.work[1]?.highlights,
        },
      ],
    });
    expect(preview()).toContain("Hilltop");
  });

  test("rewords a bullet for this CV only, and asks before losing it", async () => {
    const { draft, preview, section, store } = openCv({ view: "Plain text" });
    const job = within(section("Experience")).getByRole("listitem", {
      name: FRONTEND_JOB,
    });

    await userEvent.click(
      within(job).getByRole("button", { name: /^Frontend developer/ }),
    );
    const bullet = within(job).getByRole("textbox", { name: "Bullet 1" });
    await userEvent.clear(bullet);
    await userEvent.type(bullet, "Shipped twelve client sites.");

    const work = () => draft().sections.find(({ kind }) => kind === "work");
    const firstBullet = () => {
      const section = work();
      return section?.kind === "work"
        ? section.items[0]?.bullets[0]
        : undefined;
    };
    expect(firstBullet()).toBe("Shipped twelve client sites.");
    expect(workspaceOf(store).profile.work[0]?.highlights[0]).not.toBe(
      "Shipped twelve client sites.",
    );
    expect(preview()).toContain("- Shipped twelve client sites.");

    await userEvent.click(
      within(job).getByRole("button", { name: /^Leave out / }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Yes, leave it out" }),
    );

    expect(work()).toMatchObject({ items: [{}] });
    expect(preview()).not.toContain("Shipped twelve client sites.");
  });

  test("renames, moves and removes sections", async () => {
    const { draft, preview, section } = openCv({ view: "Plain text" });
    const kinds = () => draft().sections.map(({ kind }) => kind);
    expect(kinds()).toEqual([
      "projects",
      "work",
      "volunteer",
      "skills",
      "certificates",
      "languages",
    ]);

    await userEvent.type(
      within(section("Experience")).getByLabelText(
        "Title on the CV (optional)",
      ),
      "Paid work",
    );

    expect(preview()).toContain("PAID WORK");
    expect(draft().sections[1]).toMatchObject({ title: "Paid work" });

    await userEvent.click(
      screen.getByRole("button", { name: "Move section Paid work down" }),
    );

    expect(kinds()).toEqual([
      "projects",
      "volunteer",
      "work",
      "skills",
      "certificates",
      "languages",
    ]);

    await userEvent.click(
      within(section("Paid work")).getByRole("button", {
        name: "Remove section Paid work",
      }),
    );
    await userEvent.click(
      within(
        screen.getByRole("dialog", { name: 'Remove the section "Paid work"?' }),
      ).getByRole("button", { name: "Yes, remove it" }),
    );

    expect(kinds()).not.toContain("work");
    expect(preview()).not.toContain("Maple Street Digital");
  });

  test("adds a section with what the other sections don't show", async () => {
    const { draft, section } = openCv();
    const add = screen.getByRole("group", { name: "Add a section" });

    await userEvent.click(within(add).getByRole("button", { name: "Skills" }));

    const skillSections = () =>
      draft().sections.filter(({ kind }) => kind === "skills");
    expect(skillSections()).toEqual([
      expect.objectContaining({ kind: "skills" }),
      { kind: "skills", groups: [] },
    ]);
    const [, added] = screen.getAllByRole("region", { name: "Skills" });
    expect(added).toHaveTextContent(
      "Everything of this kind is in another section of this CV.",
    );

    await userEvent.click(
      within(section("Languages")).getByRole("button", {
        name: "Leave out Spanish",
      }),
    );
    await userEvent.click(
      within(add).getByRole("button", { name: "Languages" }),
    );

    const languages = draft().sections.filter(
      ({ kind }) => kind === "languages",
    );
    expect(languages[1]).toEqual({
      kind: "languages",
      items: [{ profileItemId: "lang_je000002" }],
    });
  });

  test("picks skills, kept in the profile's order and spelling", async () => {
    const { draft, preview, section } = openCv({ view: "Plain text" });
    const group = within(section("Skills")).getByRole("listitem", {
      name: "Frameworks and tools",
    });

    const toggle = within(group).getByRole("button", {
      name: /^Frameworks and tools/,
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(within(group).queryByLabelText("Svelte")).not.toBeInTheDocument();

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(within(group).getByLabelText("Svelte"));

    expect(preview()).toContain(
      "Frameworks and tools: React, Node.js, Vite, Playwright",
    );
    expect(within(group).getByText("4 of 5 shown")).toBeInTheDocument();

    await userEvent.click(within(group).getByLabelText("Svelte"));

    const skills = draft().sections.find(({ kind }) => kind === "skills");
    expect(skills).toMatchObject({
      groups: [
        {},
        { items: ["React", "Svelte", "Node.js", "Vite", "Playwright"] },
        {},
      ],
    });
  });

  test("downloads Markdown, plain text and JSON named after the person", async () => {
    const { draft, profile } = openCv({ view: "Plain text" });
    const createObjectURL = vi.spyOn(URL, "createObjectURL");
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    const downloads = screen.getByRole("group", { name: "Download" });

    for (const name of ["Markdown", "Plain text", "JSON"]) {
      await userEvent.click(within(downloads).getByRole("button", { name }));
    }

    const texts = await Promise.all(
      createObjectURL.mock.calls.map(([blob]) =>
        blob instanceof Blob ? blob.text() : Promise.resolve(""),
      ),
    );
    const cv = mergeCv(draft(), profile);
    expect(names).toEqual([
      "Jordan-Ellis-CV-English.md",
      "Jordan-Ellis-CV-English.txt",
      "Jordan-Ellis-CV-English.json",
    ]);
    expect(texts).toEqual([cvToMarkdown(cv), cvToText(cv), cvToJson(cv)]);
  });

  test("copies the plain text until the CV changes", async () => {
    const user = userEvent.setup();
    const { draft, profile } = openCv();

    await user.click(
      screen.getByRole("button", { name: "Copy as plain text" }),
    );

    expect(await navigator.clipboard.readText()).toBe(
      cvToText(mergeCv(draft(), profile)),
    );
    const status = within(
      screen.getByRole("group", { name: "Download" }),
    ).getByRole("status");
    expect(status).toHaveTextContent("Copied.");

    await user.type(screen.getByLabelText("Summary (optional)"), "More.");

    expect(status).toBeEmptyDOMElement();
  });

  test("previews the CV as a PDF and renders it again once edits settle", async () => {
    let made = 0;
    vi.spyOn(URL, "createObjectURL").mockImplementation(
      () => `blob:pdf-${String(++made)}`,
    );
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL");
    const { draft, profile } = openCv();

    expect(screen.getByRole("radio", { name: "PDF" })).toBeChecked();
    const frame = await screen.findByTitle("PDF preview");
    expect(frame).toHaveAttribute("src", "blob:pdf-1#navpanes=0&toolbar=0");
    expect(
      screen.getByRole("link", { name: "Open in a new tab" }),
    ).toHaveAttribute("href", "blob:pdf-1");
    expect(renderCvPdf).toHaveBeenLastCalledWith(mergeCv(draft(), profile));

    await userEvent.type(screen.getByLabelText("Summary (optional)"), "More.");

    await waitFor(
      () => {
        expect(frame).toHaveAttribute("src", "blob:pdf-2#navpanes=0&toolbar=0");
      },
      { timeout: 2000 },
    );
    // one render once the typing stops, not one per key
    expect(renderCvPdf).toHaveBeenCalledTimes(2);
    expect(renderCvPdf).toHaveBeenLastCalledWith(mergeCv(draft(), profile));
    await waitFor(() => {
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:pdf-1");
    });
  });

  test.each([
    [599, "#navpanes=0&toolbar=0"],
    [600, "#navpanes=0"],
  ])("shows the PDF toolbar only where it fits: %s px", async (width, hash) => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        callback: ResizeObserverCallback;
        constructor(callback: ResizeObserverCallback) {
          this.callback = callback;
        }
        observe() {
          const entry = { contentRect: { width } } as ResizeObserverEntry;
          this.callback([entry], this);
        }
        unobserve = () => undefined;
        disconnect = () => undefined;
      },
    );
    openCv();

    expect(
      (await screen.findByTitle("PDF preview")).getAttribute("src"),
    ).toMatch(new RegExp(`${hash}$`));
  });

  test("says when the CV is longer than it's meant to be", async () => {
    vi.mocked(renderCvPdf).mockResolvedValue(
      new Blob(["<<\n/Type /Pages\n/Count 2\n/Kids [1 0 R]\n>>"]),
    );
    openCv({ tab: "ai" });

    expect(
      await screen.findByText(/runs to 2 pages, and it's set to one/),
    ).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Length"), "Two pages");

    expect(screen.queryByText(/runs to 2 pages/)).not.toBeInTheDocument();
  });

  test("downloads the PDF on show, named after the person", async () => {
    const { draft, profile } = openCv();
    await screen.findByTitle("PDF preview");
    const createObjectURL = vi.spyOn(URL, "createObjectURL");
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });

    await userEvent.click(
      within(screen.getByRole("group", { name: "Download" })).getByRole(
        "button",
        { name: "PDF" },
      ),
    );

    expect(names).toEqual(["Jordan-Ellis-CV-English.pdf"]);
    expect(renderCvPdf).toHaveBeenCalledTimes(1);
    const [blob] = createObjectURL.mock.calls.at(-1) ?? [];
    expect(blob instanceof Blob ? await blob.text() : "").toBe(
      cvToJson(mergeCv(draft(), profile)),
    );
  });

  test("makes the PDF to download when none is on show", async () => {
    const { draft, profile } = openCv({ view: "Plain text" });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });

    await userEvent.click(
      within(screen.getByRole("group", { name: "Download" })).getByRole(
        "button",
        { name: "PDF" },
      ),
    );

    await waitFor(() => {
      expect(names).toEqual(["Jordan-Ellis-CV-English.pdf"]);
    });
    expect(renderCvPdf).toHaveBeenCalledExactlyOnceWith(
      mergeCv(draft(), profile),
    );
  });

  test("says so when the PDF can't be made", async () => {
    vi.mocked(renderCvPdf).mockRejectedValue(new Error("no fonts"));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    openCv();

    expect(
      await screen.findByText(
        "The PDF couldn't be made. Reload the page to try again; the plain text preview still works.",
      ),
    ).toBeInTheDocument();

    await userEvent.click(
      within(screen.getByRole("group", { name: "Download" })).getByRole(
        "button",
        { name: "PDF" },
      ),
    );

    expect(
      within(screen.getByRole("group", { name: "Download" })).getByRole(
        "status",
      ),
    ).toHaveTextContent(
      "The PDF couldn't be made. Reload the page and try again, or download another format.",
    );
    expect(consoleError).toHaveBeenCalled();
  });

  test("downloads the Word file, named after the person", async () => {
    const { draft, profile } = openCv({ view: "Plain text" });
    const createObjectURL = vi.spyOn(URL, "createObjectURL");
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });

    await userEvent.click(
      within(screen.getByRole("group", { name: "Download" })).getByRole(
        "button",
        { name: "Word" },
      ),
    );

    await waitFor(() => {
      expect(names).toEqual(["Jordan-Ellis-CV-English.docx"]);
    });
    expect(renderCvDocx).toHaveBeenCalledExactlyOnceWith(
      mergeCv(draft(), profile),
    );
    const [blob] = createObjectURL.mock.calls.at(-1) ?? [];
    expect(blob instanceof Blob && blob.type).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
  });

  test("says so when the Word file can't be made", async () => {
    vi.mocked(renderCvDocx).mockRejectedValueOnce(new Error("no zip"));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    openCv({ view: "Plain text" });
    const downloads = screen.getByRole("group", { name: "Download" });

    await userEvent.click(
      within(downloads).getByRole("button", { name: "Word" }),
    );

    await waitFor(() => {
      expect(within(downloads).getByRole("status")).toHaveTextContent(
        "The Word file couldn't be made. Reload the page and try again, or download another format.",
      );
    });
    expect(consoleError).toHaveBeenCalled();
  });

  test("shows plain text first where the browser can't show a PDF in the page", async () => {
    vi.spyOn(navigator, "pdfViewerEnabled", "get").mockReturnValue(false);
    openCv();

    expect(screen.getByRole("radio", { name: "Plain text" })).toBeChecked();

    await userEvent.click(screen.getByRole("radio", { name: "PDF" }));

    expect(
      screen.getByText(
        "This browser can't show a PDF inside the page. Download it to see it.",
      ),
    ).toBeInTheDocument();
    expect(renderCvPdf).not.toHaveBeenCalled();
  });

  test("offers the photo switch only when the profile has a photo", () => {
    openCv();

    expect(
      screen.queryByRole("checkbox", { name: "Show my photo" }),
    ).not.toBeInTheDocument();
  });

  test("hides the photo on this CV and makes the PDF again without it", async () => {
    const { draft, profile } = openCv({ photo: SAMPLE_PHOTO });
    await screen.findByTitle("PDF preview");
    expect(renderCvPdf).toHaveBeenLastCalledWith(
      expect.objectContaining({ photo: SAMPLE_PHOTO }),
    );
    const show = screen.getByRole("checkbox", { name: "Show my photo" });
    expect(show).toBeChecked();

    await userEvent.click(show);

    expect(draft().hidePhoto).toBe(true);
    await waitFor(
      () => {
        expect(renderCvPdf).toHaveBeenCalledTimes(2);
      },
      { timeout: 2000 },
    );
    expect(renderCvPdf).toHaveBeenLastCalledWith(mergeCv(draft(), profile));
    expect(vi.mocked(renderCvPdf).mock.lastCall?.[0].photo).toBeUndefined();

    await userEvent.click(show);

    expect(draft()).not.toHaveProperty("hidePhoto");
  });
});
