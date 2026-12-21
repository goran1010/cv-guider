import { renderHook } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { emptyProfile, type Workspace } from "../../../../src/core/index.ts";
import { fixtureWorkspace } from "../../../../src/core/testing/fixtures.ts";
import { WorkspaceStoreContext } from "../../../../src/contextData/WorkspaceStoreContext.ts";
import { memoryStorage } from "../../../../src/utils/memoryStorage.ts";
import { createWorkspaceStore } from "../../../../src/utils/workspaceStore.ts";
import { useAiInputProblems } from "../../../../src/components/CvPage/useAiInputProblems.ts";

function problemsWith(change: (workspace: Workspace) => void) {
  const store = createWorkspaceStore(memoryStorage());
  const workspace = fixtureWorkspace("self-taught-developer");
  change(workspace);
  store.replace(workspace);
  return renderHook(() => useAiInputProblems(0), {
    wrapper: ({ children }) => (
      <WorkspaceStoreContext value={store}>{children}</WorkspaceStoreContext>
    ),
  }).result.current;
}

describe("useAiInputProblems", () => {
  test("finds none in a complete profile", () => {
    expect(problemsWith(() => undefined)).toEqual([]);
  });

  test("asks for something to work with first", () => {
    const problems = problemsWith((workspace) => {
      workspace.profile = emptyProfile();
      workspace.drafts = [];
    });

    expect(problems).toEqual([
      {
        text: expect.stringMatching(/nothing to work with yet/) as string,
        to: "/profile/projects",
      },
    ]);
  });

  test("names the sections with something to fix", () => {
    const problems = problemsWith(({ profile, drafts }) => {
      const [job] = profile.work;
      const [project] = profile.projects;
      const [draft] = drafts;
      if (!job || !project || !draft) throw new Error("Not in the fixture");
      job.role = "";
      job.startDate = "20";
      project.name = " ";
      draft.preferences.jobDescription = "a".repeat(8_001);
    });

    expect(problems).toEqual([
      { text: "Projects in your info: 1 to fix", to: "/profile/projects" },
      { text: "Work in your info: 2 to fix", to: "/profile/work" },
      { text: "What this CV is for, under Write the whole CV: 1 to fix" },
    ]);
  });

  test("doesn't mind the basics, which are never sent", () => {
    expect(
      problemsWith(({ profile }) => {
        profile.basics.name = "";
        profile.basics.email = "not an address";
      }),
    ).toEqual([]);
  });
});
