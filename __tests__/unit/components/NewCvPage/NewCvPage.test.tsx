import { act, fireEvent, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import {
  JOB_DESCRIPTION_MAX_LENGTH,
  PROVIDERS,
  emptyWorkspace,
  type Workspace,
} from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { memoryAiSettingsStore, renderApp } from "../../../utils/render.tsx";

vi.mock("../../../../src/components/CvPdf/utils/render.tsx", () => ({
  renderCvPdf: vi.fn(() => Promise.resolve(new Blob())),
}));

async function openNewCv(
  change: (workspace: Workspace) => void = () => undefined,
) {
  const workspace = fixtureWorkspace("graduate");
  workspace.drafts = [];
  change(workspace);
  const rendered = renderApp({ path: "/cvs", store: storeWith(workspace) });
  await userEvent.click(screen.getByRole("link", { name: "New CV" }));
  return { ...rendered, drafts: () => workspaceOf(rendered.store).drafts };
}

const role = () => screen.getByLabelText("Target role (optional)");
const jobAd = () => screen.getByLabelText("Job description (optional)");
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));
const openTab = () => screen.getByRole("tab", { selected: true }).textContent;

describe("NewCvPage", () => {
  test("makes nothing until it's told how to start", async () => {
    const { drafts } = await openNewCv();

    await userEvent.type(role(), "Junior developer");

    expect(drafts()).toEqual([]);
  });

  test("makes a CV for the role and the job, named after the role", async () => {
    const { drafts, router } = await openNewCv();
    await userEvent.type(role(), "Junior developer ");
    await userEvent.type(jobAd(), "We build maps.");

    await press("Write it with AI");

    const [draft] = drafts();
    expect(draft).toMatchObject({
      name: "Junior developer",
      preferences: {
        targetRole: "Junior developer",
        jobDescription: "We build maps.",
      },
    });
    expect(draft?.sections).toHaveLength(7);
    expect(router.state.location.pathname).toBe(`/cvs/${draft?.id ?? ""}`);
    expect(openTab()).toBe("AI assistant");
  });

  test("needs neither, and keeps the AI out of the way of who writes it themselves", async () => {
    const { drafts } = await openNewCv();

    await press("Write it myself");

    const [draft] = drafts();
    expect(draft?.name).toBe("Untitled CV");
    expect(draft?.preferences).not.toHaveProperty("targetRole");
    expect(draft?.preferences).not.toHaveProperty("jobDescription");
    expect(openTab()).toBe("Edit");
  });

  test("goes back to the list, not to making another one", async () => {
    const { router } = await openNewCv();
    await press("Write it myself");

    await act(() => router.navigate(-1));

    expect(router.state.location.pathname).toBe("/cvs");
  });

  test("points out contact details in the job ad, and takes them out", async () => {
    const { drafts } = await openNewCv();
    await userEvent.click(jobAd());
    await userEvent.paste("We build maps. Apply to jobs@example.com.");

    expect(screen.getByText(/^There are contact details/)).toHaveTextContent(
      "There are contact details in the text: jobs@example.com. The AI doesn't need them.",
    );
    await press("Take them out");
    await press("Write it with AI");

    expect(drafts()[0]?.preferences.jobDescription).toBe(
      "We build maps. Apply to [email].",
    );
  });

  test("says when the job ad is too long", async () => {
    await openNewCv();

    fireEvent.change(jobAd(), {
      target: { value: "a".repeat(JOB_DESCRIPTION_MAX_LENGTH + 1) },
    });

    expect(jobAd()).toBeInvalid();
    expect(jobAd()).toHaveAccessibleDescription(/at most 8,000 characters/);
  });

  test("mentions the key only to somebody without one", () => {
    const aiSettingsStore = memoryAiSettingsStore();
    const { unmount } = renderApp({
      path: "/cvs/new",
      store: storeWith(fixtureWorkspace("graduate")),
      aiSettingsStore,
    });
    const withAi = () =>
      screen.getByRole("button", { name: "Write it with AI" });
    expect(withAi()).toHaveAccessibleDescription(
      /an AI key of your own. It's free, needs no payment card/,
    );
    unmount();

    aiSettingsStore.save({
      provider: "groq",
      apiKey: "gsk_test1234",
      model: PROVIDERS.groq.defaultModel,
      remember: false,
    });
    renderApp({
      path: "/cvs/new",
      store: storeWith(fixtureWorkspace("graduate")),
      aiSettingsStore,
    });
    expect(withAi()).not.toHaveAccessibleDescription(/key/);
  });

  test("leads to the profile while there's nothing to put on a CV", () => {
    renderApp({ path: "/cvs/new", store: storeWith(emptyWorkspace()) });

    expect(screen.getByRole("link", { name: "a project" })).toHaveAttribute(
      "href",
      "/profile/projects",
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
