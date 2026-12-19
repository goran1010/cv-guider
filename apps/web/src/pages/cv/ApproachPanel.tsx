import {
  inputIssue,
  proposeApproach,
  type CvApproach,
  type CvDraft,
  type Recommendation,
} from "@cv-guider/core";
import { Link } from "react-router";
import { AiRun } from "../../ai/AiRun.tsx";
import type { Update } from "../../fields/update.ts";
import { Button } from "../../ui/Button.tsx";
import { Section } from "../../ui/Section.tsx";
import { useWorkspace } from "../../workspace/hooks.ts";
import { Conflicts } from "./Conflicts.tsx";
import { MissingInfoList } from "./MissingInfoList.tsx";
import { RecommendationItem } from "./RecommendationItem.tsx";
import { useAiInputProblems } from "./use-ai-input-problems.ts";

// changes the recommendations it picks out, and leaves the rest alone
type Decide = (
  which: (recommendation: Recommendation) => boolean,
  recipe: (recommendation: Recommendation) => Recommendation,
) => void;

interface RecommendationsProps {
  recommendations: readonly Recommendation[];
  decide: Decide;
}

function Recommendations({ recommendations, decide }: RecommendationsProps) {
  const pending = recommendations.filter(
    ({ decision }) => decision === "pending",
  ).length;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm">
          Accept what you agree with. Only that counts when the AI writes the
          CV.
        </p>
        {pending > 0 && (
          <Button
            onClick={() => {
              decide(
                ({ decision }) => decision === "pending",
                (current) => ({ ...current, decision: "accepted" }),
              );
            }}
          >
            {pending === recommendations.length
              ? "Accept all"
              : "Accept the rest"}
          </Button>
        )}
      </div>
      <ol className="divide-y divide-stone-100">
        {recommendations.map((recommendation) => (
          <RecommendationItem
            key={recommendation.id}
            recommendation={recommendation}
            update={(recipe) => {
              decide(({ id }) => id === recommendation.id, recipe);
            }}
          />
        ))}
      </ol>
    </>
  );
}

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

  const decide: Decide = (which, recipe) => {
    updateDraft((current) =>
      current.approach
        ? {
            ...current,
            approach: {
              ...current.approach,
              recommendations: current.approach.recommendations.map((entry) =>
                which(entry) ? recipe(entry) : entry,
              ),
            },
          }
        : current,
    );
  };

  return (
    <Section title="Approach">
      {approach === undefined ? (
        <p className="text-sm">
          The AI can plan this CV with you first: what to put forward, what to
          leave out and why. It goes by your profile, what this CV is for and
          the guidelines that are on, and it changes nothing by itself.
        </p>
      ) : (
        <>
          <Conflicts conflicts={approach.conflicts} />
          <Recommendations
            recommendations={approach.recommendations}
            decide={decide}
          />
          <MissingInfoList questions={approach.missingInfo} />
        </>
      )}
      {!guidelines.some(({ enabled }) => enabled) && (
        <p className="text-sm">
          No guidelines are on, so it would go by common practice. See{" "}
          <Link className="underline" to="/guidance">
            Guidance
          </Link>
          .
        </p>
      )}
      <AiRun
        label={approach ? "Propose another approach" : "Propose an approach"}
        confirm={
          approach && {
            question: "Replace this approach?",
            note: "What you decided about its recommendations goes with it.",
            label: "Yes, propose another",
          }
        }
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
