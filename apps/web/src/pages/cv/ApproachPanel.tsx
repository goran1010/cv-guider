import {
  inputIssue,
  proposeApproach,
  type CvApproach,
  type CvDraft,
} from "@cv-guider/core";
import { AiRun } from "../../ai/AiRun.tsx";
import type { Update } from "../../fields/update.ts";
import { Section } from "../../ui/Section.tsx";
import { useWorkspace } from "../../workspace/hooks.ts";
import { RecommendationItem } from "./RecommendationItem.tsx";
import { useAiInputProblems } from "./use-ai-input-problems.ts";

interface ApproachPanelProps {
  draft: CvDraft;
  draftIndex: number;
  updateDraft: Update<CvDraft>;
}

export function ApproachPanel({
  draft,
  draftIndex,
  updateDraft,
}: ApproachPanelProps) {
  const { profile, guidelines } = useWorkspace();
  const problems = useAiInputProblems(draftIndex);
  const { approach, preferences } = draft;
  const input = { profile, guidelines, preferences };

  return (
    <Section title="Approach">
      {approach === undefined ? (
        <p className="text-sm">
          The AI can plan this CV with you first: what to put forward, what to
          leave out and why. It goes by your profile, what this CV is for and
          the guidelines that are on, and it changes nothing by itself.
        </p>
      ) : (
        <ol className="divide-y divide-stone-100">
          {approach.recommendations.map((recommendation) => (
            <RecommendationItem
              key={recommendation.id}
              recommendation={recommendation}
            />
          ))}
        </ol>
      )}
      <AiRun
        label={approach ? "Propose another approach" : "Propose an approach"}
        confirmLabel={approach && "Replace this approach"}
        problems={problems}
        warning={({ provider }) => inputIssue(provider, input)?.message}
        work={async (client, signal) =>
          (await proposeApproach(client, input, { signal })).approach
        }
        onDone={(proposed: CvApproach) => {
          updateDraft((current) => ({ ...current, approach: proposed }));
        }}
      />
    </Section>
  );
}
