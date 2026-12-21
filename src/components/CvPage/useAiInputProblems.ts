import type { InputProblem } from "../ai/AiActions.tsx";
import { profileItemNames } from "../../core/index.ts";
import { useIssues, useWorkspace } from "../../customHooks/useWorkspace.ts";
import { PROFILE_SECTIONS } from "../ProfilePage/utils/sections.tsx";

const toFix = (count: number) => `${String(count)} to fix`;

// What has to be put right before the AI can work on a CV. Basics aren't among it: they're
// never sent.
export function useAiInputProblems(draftIndex: number): InputProblem[] {
  const { profile } = useWorkspace();
  const issues = useIssues();

  if (profileItemNames(profile).size === 0) {
    return [
      {
        text: "Your info has nothing to work with yet: add a project, a job or your education",
        to: "/profile/projects",
      },
    ];
  }
  const preferences = issues.countUnder(["drafts", draftIndex, "preferences"]);
  return [
    ...PROFILE_SECTIONS.filter(({ id }) => id !== "basics").flatMap(
      ({ id, label }) => {
        const count = issues.countUnder(["profile", id]);
        return count === 0
          ? []
          : [
              {
                text: `${label} in your info: ${toFix(count)}`,
                to: `/profile/${id}`,
              },
            ];
      },
    ),
    ...(preferences === 0
      ? []
      : [
          {
            text: `What this CV is for, under Write the whole CV: ${toFix(preferences)}`,
          },
        ]),
  ];
}
