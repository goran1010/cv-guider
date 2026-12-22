import { fireEvent, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import {
  JOB_DESCRIPTION_MAX_LENGTH,
  generateUserMessage,
  newDraft,
} from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { storeWith, workspaceOf } from "../../../utils/renderWithStore.tsx";
import { renderApp } from "../../../utils/render.tsx";

vi.mock("../../../../src/components/CvPdf/utils/render.tsx", () => ({
  renderCvPdf: vi.fn(() => Promise.resolve(new Blob())),
}));

async function openPreferences() {
  const workspace = fixtureWorkspace("graduate");
  const draft = newDraft(workspace.profile, { name: "Graduate roles" });
  workspace.drafts = [draft];
  const store = storeWith(workspace);
  renderApp({ path: `/cvs/${draft.id}?tab=ai`, store });
  const more = screen.getByText(/^More: country/);
  await userEvent.click(more);
  return {
    more,
    saved: () => {
      const [current] = workspaceOf(store).drafts;
      if (!current) throw new Error("the draft is gone");
      return { ...workspaceOf(store), draft: current };
    },
  };
}

describe("PreferencesForm", () => {
  test("saves what's typed, and the AI gets all of it", async () => {
    const { saved, more } = await openPreferences();

    expect(more).not.toHaveTextContent("filled in");
    await userEvent.type(
      screen.getByLabelText("Target role (optional)"),
      "Junior developer",
    );
    await userEvent.type(
      screen.getByLabelText("Job description (optional)"),
      "We build maps.",
    );
    await userEvent.type(screen.getByLabelText("Market (optional)"), "UK");
    await userEvent.selectOptions(screen.getByLabelText("Length"), "Two pages");
    await userEvent.type(screen.getByLabelText("Tone (optional)"), "Plain");
    await userEvent.type(
      screen.getByLabelText("Custom instructions (optional)"),
      "Lead with the maps project.",
    );

    const { draft, profile, guidelines } = saved();
    expect(draft.preferences).toEqual({
      targetRole: "Junior developer",
      jobDescription: "We build maps.",
      market: "UK",
      language: "en",
      length: "two-pages",
      tone: "Plain",
      templateId: "classic",
      customInstructions: "Lead with the maps project.",
    });
    expect(more).toHaveTextContent("3 filled in");
    const message = generateUserMessage({ profile, guidelines, draft });
    for (const text of ["We build maps.", "Lead with the maps project."]) {
      expect(message).toContain(text);
    }
  });

  test("drops a field that's emptied", async () => {
    const { saved } = await openPreferences();
    const market = screen.getByLabelText("Market (optional)");

    await userEvent.type(market, "UK");
    await userEvent.clear(market);

    expect(saved().draft.preferences).not.toHaveProperty("market");
  });

  test("points out contact details in the job ad, and takes them out", async () => {
    const { saved } = await openPreferences();
    const jobAd = screen.getByLabelText("Job description (optional)");

    fireEvent.change(jobAd, {
      target: { value: "We build maps. Call 07700 900123." },
    });

    expect(screen.getByText(/^There are contact details/)).toHaveTextContent(
      "There are contact details in the text: 07700 900123. The AI doesn't need them.",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Take them out" }),
    );
    expect(saved().draft.preferences.jobDescription).toBe(
      "We build maps. Call [phone number].",
    );
    expect(screen.queryByText(/^There are contact details/)).toBeNull();
  });

  test("keeps a job ad that's too long, and says so", async () => {
    const { saved } = await openPreferences();
    const jobAd = screen.getByLabelText("Job description (optional)");
    const text = "a".repeat(JOB_DESCRIPTION_MAX_LENGTH + 1);

    fireEvent.change(jobAd, { target: { value: text } });

    expect(saved().draft.preferences.jobDescription).toBe(text);
    expect(jobAd).toBeInvalid();
    expect(jobAd).toHaveAccessibleDescription(/at most 8,000 characters/);
  });
});
