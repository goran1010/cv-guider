import type { CvApproach, CvDraft, Recommendation } from "../../core/index.ts";
import type { Update } from "../../utils/update.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { Conflicts } from "./Conflicts.tsx";
import { MissingInfoList } from "./MissingInfoList.tsx";
import { RecommendationItem } from "./RecommendationItem.tsx";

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

const focusOn = (element: HTMLElement | null) => {
  element?.focus();
};

interface PlanProps {
  approach: CvApproach;
  updateDraft: Update<CvDraft>;
  // whether it has just come in, which is where the person goes on reading
  isNew: boolean;
}

export function Plan({ approach, updateDraft, isNew }: PlanProps) {
  const { recommendations, conflicts, missingInfo } = approach;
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
    <>
      <h3
        // another plan is a heading of its own, to be read from the start
        key={recommendations[0]?.id}
        ref={isNew ? focusOn : undefined}
        tabIndex={-1}
        className="font-semibold text-stone-900"
      >
        The plan
      </h3>
      <Conflicts conflicts={conflicts} />
      <Recommendations recommendations={recommendations} decide={decide} />
      <MissingInfoList questions={missingInfo} />
    </>
  );
}
