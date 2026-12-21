import { useState } from "react";
import { Link } from "react-router";
import { aiAction } from "../ai/utils/aiAction.ts";
import { AiActions } from "../ai/AiActions.tsx";
import {
  changedPreferences,
  generate,
  inputIssue,
  proposeApproach,
  withSuggestion,
  type CvDraft,
  type PreferenceForAi,
} from "../../core/index.ts";
import type { Update } from "../../utils/update.ts";
import { Notice } from "../sharedComponents/Notice.tsx";
import { useFromHere } from "../../customHooks/useWayBack.ts";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";
import { counted, theCounted } from "./utils/counted.ts";
import { Plan } from "./Plan.tsx";
import { useAiInputProblems } from "./useAiInputProblems.ts";
import { WrittenBy } from "./WrittenBy.tsx";

const LIST = new Intl.ListFormat("en");

const PREFERENCE_NAMES: Record<PreferenceForAi, string> = {
  targetRole: "the target role",
  length: "the length",
  jobDescription: "the job description",
  market: "the market",
  tone: "the tone",
  customInstructions: "your own instructions",
  language: "the language",
};

function WhatItGoesBy({ approach }: Pick<CvDraft, "approach">) {
  const { guidelines } = useWorkspace();
  const fromHere = useFromHere();
  const on = guidelines.filter(({ enabled }) => enabled).length;
  const recommendations = approach?.recommendations ?? [];
  const having = (wanted: "accepted" | "pending") =>
    recommendations.filter(({ decision }) => decision === wanted).length;
  const accepted = having("accepted");
  const pending = having("pending");
  const sources = [
    "your info",
    "what this CV is for",
    ...(accepted > 0
      ? [`${theCounted(accepted, "recommendation")} you accepted`]
      : []),
    ...(on > 0
      ? [`${theCounted(on, "guideline")} that ${on === 1 ? "is" : "are"} on`]
      : []),
  ];
  return (
    <>
      <p>
        The AI writes the headline, the summary and the sections from{" "}
        {LIST.format(sources)}. You can change all of it afterwards.
      </p>
      {pending > 0 && (
        <p>
          {counted(pending, "recommendation")} in the plan{" "}
          {pending === 1 ? "is" : "are"} still open and won't count.
        </p>
      )}
      {on === 0 && (
        <p>
          No guidelines are on, so it goes by common practice. See{" "}
          <Link className="underline" to="/guidance" state={fromHere}>
            Advice
          </Link>
          .
        </p>
      )}
    </>
  );
}

interface WriteWithAiProps {
  draft: CvDraft;
  draftIndex: number;
  updateDraft: Update<CvDraft>;
  onWritten: () => void;
}

// where the AI works on the CV as a whole: the plan first, for who wants one, then the text
export function WriteWithAi({
  draft,
  draftIndex,
  updateDraft,
  onWritten,
}: WriteWithAiProps) {
  const { profile, guidelines } = useWorkspace();
  const problems = useAiInputProblems(draftIndex);
  const { preferences, approach, writtenBy, suggestion } = draft;
  const [hasNewPlan, setHasNewPlan] = useState(false);
  const changed = changedPreferences(draft);
  const input = { profile, guidelines, preferences };
  const hasAim =
    preferences.targetRole !== undefined ||
    preferences.jobDescription !== undefined;
  // a plan lists these among its questions
  const requests = approach === undefined ? (writtenBy?.requests ?? []) : [];

  const plan = aiAction({
    label: approach ? "Plan it again" : "Show me a plan first",
    variant: "secondary",
    confirm: approach && {
      question: "Replace this plan?",
      note: "What you decided about its recommendations goes with it.",
      label: "Yes, plan it again",
    },
    work: async (client, signal) =>
      (await proposeApproach(client, input, { signal })).approach,
    onDone: (proposed) => {
      updateDraft((current) => ({ ...current, approach: proposed }));
      setHasNewPlan(true);
    },
  });
  const write = aiAction({
    label: suggestion ? "Write another version" : "Write a version",
    confirm: suggestion && {
      question: "Replace the AI's version?",
      note: "The one that's waiting for your decision goes, and the new one takes its place. Your CV stays as it is.",
      label: "Yes, write another",
    },
    work: async (client, signal) =>
      (await generate(client, { profile, guidelines, draft }, { signal }))
        .draft,
    onDone: (written) => {
      updateDraft((current) => withSuggestion(current, written, profile));
      onWritten();
    },
  });

  return (
    <div className="flex flex-col gap-3">
      {changed.length > 0 && (
        <Notice>
          You've changed{" "}
          {LIST.format(changed.map((key) => PREFERENCE_NAMES[key]))} since the
          AI wrote {suggestion ? "its version" : "this CV"}. The text stays as
          it is until you ask for another version.
        </Notice>
      )}
      <div className="flex flex-col gap-3 rounded-lg border border-indigo-200 bg-white p-4 text-sm text-stone-700 [&_p]:max-w-[75ch]">
        {approach !== undefined && (
          <Plan
            approach={approach}
            updateDraft={updateDraft}
            isNew={hasNewPlan}
          />
        )}
        {approach !== undefined && <hr className="border-stone-200" />}
        <WhatItGoesBy approach={approach} />
        {approach === undefined && (
          <p>
            With a plan first, the AI proposes what to put forward and what to
            leave out, with its reasons, for you to decide on.
          </p>
        )}
        {!hasAim && (
          <p>
            There's no target role or job description yet, so it would be a
            general CV. Say above what it's for, and it's written for that.
          </p>
        )}
        <AiActions
          actions={[write, plan]}
          problems={problems}
          warning={({ provider }) => inputIssue(provider, input)?.message}
        />
        {writtenBy !== undefined && <WrittenBy {...writtenBy} />}
      </div>
      {requests.map((request) => (
        <Notice key={request}>{request}</Notice>
      ))}
    </div>
  );
}
