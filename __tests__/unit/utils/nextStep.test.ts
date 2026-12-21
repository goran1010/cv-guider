import { describe, expect, test } from "vitest";
import {
  emptyWorkspace,
  newDraft,
  type Workspace,
} from "../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../src/core/testing/fixtures.ts";
import { nextStep } from "../../../src/utils/nextStep.ts";

const workspaceWith = (change: (workspace: Workspace) => void): Workspace => {
  const workspace = emptyWorkspace();
  change(workspace);
  return workspace;
};
const { profile } = fixtureWorkspace("graduate");

describe("nextStep", () => {
  test.each<[string, (workspace: Workspace) => void, string, string]>([
    [
      "a new visitor",
      () => undefined,
      "Start with your info",
      "/profile/basics",
    ],
    [
      "a name and nothing else",
      (workspace) => {
        workspace.profile.basics.name = "Noor";
      },
      "Go on with your info",
      "/profile/projects",
    ],
    [
      "notes without a name",
      (workspace) => {
        workspace.profile.notes = "Open to remote work";
      },
      "Go on with your info",
      "/profile/basics",
    ],
    [
      "a profile and no CV",
      (workspace) => {
        workspace.profile = profile;
      },
      "Make your first CV",
      "/cvs/new",
    ],
  ])("leads %s on", (_, change, label, to) => {
    expect(nextStep(workspaceWith(change))).toEqual({ label, to });
  });

  test("leads back to the CV that was edited last", () => {
    const [older, newer, unnamed] = [
      ["Older", "2026-12-01"],
      ["Newer", "2026-12-03"],
      [" ", "2026-12-04"],
    ].map(([name = "", day = ""]) =>
      newDraft(profile, { name, now: new Date(day) }),
    );
    if (!older || !newer || !unnamed) throw new Error("expected three CVs");

    expect(
      nextStep(workspaceWith(({ drafts }) => drafts.push(newer, older))),
    ).toEqual({ label: "Go on with Newer", to: `/cvs/${newer.id}` });
    expect(
      nextStep(workspaceWith(({ drafts }) => drafts.push(newer, unnamed))),
    ).toMatchObject({ label: "Go on with your CV" });
  });
});
