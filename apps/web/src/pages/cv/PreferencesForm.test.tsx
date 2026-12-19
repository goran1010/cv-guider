import {
  JOB_DESCRIPTION_MAX_LENGTH,
  generateUserMessage,
  newDraft,
} from "@cv-guider/core";
import { fixtureWorkspace } from "@cv-guider/core/testing/fixtures.ts";
import { fireEvent, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { storeWith, workspaceOf } from "../../test/render-with-store.tsx";
import { renderApp } from "../../test/render.tsx";

vi.mock("../../pdf/render.tsx", () => ({
  renderCvPdf: vi.fn(() => Promise.resolve(new Blob())),
}));

async function openPreferences() {
  const workspace = fixtureWorkspace("graduate");
  const draft = newDraft(workspace.profile, { name: "Graduate roles" });
  workspace.drafts = [draft];
  const store = storeWith(workspace);
  renderApp({ path: `/cvs/${draft.id}`, store });
  const heading = screen.getByRole("heading", { name: "What this CV is for" });
  await userEvent.click(heading);
  return {
    heading,
    saved: () => {
      const [current] = workspaceOf(store).drafts;
      if (!current) throw new Error("the draft is gone");
      return { ...workspaceOf(store), draft: current };
    },
  };
}

describe("PreferencesForm", () => {
  it("saves what's typed, and the AI gets all of it", async () => {
    const { saved, heading } = await openPreferences();

    expect(heading.parentElement).toHaveTextContent(
      "No target role yet, one page",
    );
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
    expect(heading.parentElement).toHaveTextContent(
      "Junior developer, two pages",
    );
    const message = generateUserMessage({ profile, guidelines, draft });
    for (const text of ["We build maps.", "Lead with the maps project."]) {
      expect(message).toContain(text);
    }
  });

  it("drops a field that's emptied", async () => {
    const { saved } = await openPreferences();
    const market = screen.getByLabelText("Market (optional)");

    await userEvent.type(market, "UK");
    await userEvent.clear(market);

    expect(saved().draft.preferences).not.toHaveProperty("market");
  });

  it("keeps a job ad that's too long, and says so at the field and in the header", async () => {
    const { saved, heading } = await openPreferences();
    const jobAd = screen.getByLabelText("Job description (optional)");
    const text = "a".repeat(JOB_DESCRIPTION_MAX_LENGTH + 1);

    fireEvent.change(jobAd, { target: { value: text } });

    expect(saved().draft.preferences.jobDescription).toBe(text);
    expect(jobAd).toBeInvalid();
    expect(jobAd).toHaveAccessibleDescription(/at most 8,000 characters/);
    expect(heading.parentElement).toHaveTextContent("1 to fix");
  });
});
