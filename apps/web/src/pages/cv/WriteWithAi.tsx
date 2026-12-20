import {
  duplicateDraft,
  generate,
  hasSameContent,
  inputIssue,
  isUntouched,
  proposeApproach,
  withWrittenContent,
  type CvDraft,
} from "@cv-guider/core";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { aiAction } from "../../ai/ai-action.ts";
import { AiActions } from "../../ai/AiActions.tsx";
import type { Update } from "../../fields/update.ts";
import { formatTimestamp } from "../../format.ts";
import { useFromThisCv } from "../../from-cv.ts";
import { Fold } from "../../ui/Fold.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { useWorkspace, useWorkspaceStore } from "../../workspace/hooks.ts";
import { isByHand } from "./by-hand.ts";
import { counted, theCounted } from "./counted.ts";
import { GuidelineList } from "./GuidelineList.tsx";
import { Plan } from "./Plan.tsx";
import { useAiInputProblems } from "./use-ai-input-problems.ts";

const LIST = new Intl.ListFormat("en");

function inShort({ approach, writtenBy }: CvDraft): string | undefined {
  if (writtenBy !== undefined) {
    return `Written on ${formatTimestamp(writtenBy.at)}`;
  }
  if (approach !== undefined) {
    const { recommendations } = approach;
    const accepted = recommendations.filter(
      ({ decision }) => decision === "accepted",
    ).length;
    return `Planned, ${String(accepted)} of ${counted(recommendations.length, "recommendation")} accepted`;
  }
  return undefined;
}

function WhatItGoesBy({ approach }: Pick<CvDraft, "approach">) {
  const { guidelines } = useWorkspace();
  const fromThisCv = useFromThisCv();
  const on = guidelines.filter(({ enabled }) => enabled).length;
  const recommendations = approach?.recommendations ?? [];
  const having = (wanted: "accepted" | "pending") =>
    recommendations.filter(({ decision }) => decision === wanted).length;
  const accepted = having("accepted");
  const pending = having("pending");
  const sources = [
    "your profile",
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
          <Link className="underline" to="/guidance" state={fromThisCv}>
            Guidance
          </Link>
          .
        </p>
      )}
    </>
  );
}

function Record({
  writtenBy: { recommendations, guidelineIds },
}: {
  writtenBy: NonNullable<CvDraft["writtenBy"]>;
}) {
  const wentBy = [
    ...(recommendations.length > 0
      ? [counted(recommendations.length, "recommendation")]
      : []),
    ...(guidelineIds.length > 0
      ? [counted(guidelineIds.length, "guideline")]
      : []),
  ];
  if (wentBy.length === 0) return null;
  return (
    <details className="text-stone-600">
      <summary>When it wrote this CV, it went by {LIST.format(wentBy)}</summary>
      <div className="mt-2 space-y-2">
        {recommendations.length > 0 && (
          <ul aria-label="Recommendations" className="list-disc space-y-1 pl-5">
            {recommendations.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        )}
        {guidelineIds.length > 0 && (
          <ul aria-label="Guidelines" className="list-disc space-y-1 pl-5">
            <GuidelineList ids={guidelineIds} />
          </ul>
        )}
      </div>
    </details>
  );
}

interface WriteWithAiProps {
  draft: CvDraft;
  draftIndex: number;
  updateDraft: Update<CvDraft>;
}

// where the AI works on the CV as a whole: the plan first, for who wants one, then the text.
// Once there's a text it closes to one line, which leaves the page to the text
export function WriteWithAi({
  draft,
  draftIndex,
  updateDraft,
}: WriteWithAiProps) {
  const store = useWorkspaceStore();
  const { profile, guidelines } = useWorkspace();
  const problems = useAiInputProblems(draftIndex);
  const summaryRef = useRef<HTMLElement>(null);
  const { preferences, approach, writtenBy } = draft;
  const locationState: unknown = useLocation().state;
  const [open, setOpen] = useState(
    () =>
      writtenBy === undefined &&
      !isByHand(locationState) &&
      (approach !== undefined || isUntouched(draft, profile)),
  );
  const [latest, setLatest] = useState<
    | { did: "plan" }
    | {
        did: "write";
        // of what was there before
        copy: CvDraft | null;
      }
    | null
  >(null);
  useEffect(() => {
    // what had the focus is inside, where the keyboard can't get to once it's closed
    if (latest?.did === "write") summaryRef.current?.focus();
  }, [latest]);

  const input = { profile, guidelines, preferences };
  const hasAim =
    preferences.targetRole !== undefined ||
    preferences.jobDescription !== undefined;
  // a plan lists these among its questions
  const requests = approach === undefined ? (writtenBy?.requests ?? []) : [];

  function replaceContent(
    { before, written }: { before: CvDraft; written: CvDraft },
    keepCopy: boolean,
  ) {
    const state = store.getState();
    if (state.status !== "ready") return;
    const current = state.workspace.drafts.find(({ id }) => id === draft.id);
    if (current === undefined) return;
    // what was typed while the AI was writing isn't lost either
    const copy =
      keepCopy || !hasSameContent(current, before)
        ? duplicateDraft(current)
        : null;
    store.update((workspace) => ({
      ...workspace,
      drafts: workspace.drafts.flatMap((entry) =>
        entry.id === current.id
          ? [withWrittenContent(entry, written), ...(copy ? [copy] : [])]
          : [entry],
      ),
    }));
    setLatest({ did: "write", copy });
    setOpen(false);
  }

  const plan = aiAction({
    label: approach ? "Plan it again" : "Plan it first",
    variant: approach ? "secondary" : "primary",
    confirm: approach && {
      question: "Replace this plan?",
      note: "What you decided about its recommendations goes with it.",
      label: "Yes, plan it again",
    },
    work: async (client, signal) =>
      (await proposeApproach(client, input, { signal })).approach,
    onDone: (proposed) => {
      updateDraft((current) => ({ ...current, approach: proposed }));
      setLatest({ did: "plan" });
    },
  });
  const write = aiAction({
    label: "Write the whole CV",
    variant: approach ? "primary" : "secondary",
    confirm: isUntouched(draft, profile)
      ? undefined
      : {
          question: "Write over this CV?",
          note: "This replaces the headline, the summary and all sections.",
          label: "Write over it",
          alternativeLabel: "Keep a copy, then write over it",
        },
    work: async (client, signal) => ({
      before: draft,
      written: (
        await generate(client, { profile, guidelines, draft }, { signal })
      ).draft,
    }),
    onDone: replaceContent,
  });
  const status = inShort(draft);

  return (
    <div className="flex flex-col gap-3">
      <Fold
        title="Write with AI"
        inShort={
          status !== undefined && (
            <span className="text-sm text-stone-500">{status}</span>
          )
        }
        open={open}
        onToggle={setOpen}
        summaryRef={summaryRef}
      >
        <div className="flex flex-col gap-3 text-sm text-stone-700 [&_p]:max-w-[75ch]">
          {writtenBy !== undefined && <Record writtenBy={writtenBy} />}
          {approach !== undefined && (
            <Plan
              approach={approach}
              updateDraft={updateDraft}
              isNew={latest?.did === "plan"}
            />
          )}
          {approach !== undefined && <hr className="border-stone-200" />}
          <WhatItGoesBy approach={approach} />
          {approach === undefined && (
            <p>
              Plan it first, and the AI proposes what to put forward and what to
              leave out, with its reasons, for you to decide on. That changes
              nothing on the CV yet.
            </p>
          )}
          {!hasAim && (
            <p>
              There's no target role or job description yet, so it would be a
              general CV. Say above what it's for, and it's written for that.
            </p>
          )}
          <AiActions
            actions={approach === undefined ? [plan, write] : [write, plan]}
            problems={problems}
            warning={({ provider }) => inputIssue(provider, input)?.message}
          />
        </div>
      </Fold>
      {latest?.did === "write" && (
        <Notice>
          <p>
            The AI has written this CV. Read it through and change what you like
            below, by hand or with AI.
          </p>
          {latest.copy !== null && (
            <p className="mt-1">
              What was here is kept as{" "}
              <Link className="underline" to={`/cvs/${latest.copy.id}`}>
                {latest.copy.name}
              </Link>
              .
            </p>
          )}
        </Notice>
      )}
      {requests.map((request) => (
        <Notice key={request}>{request}</Notice>
      ))}
    </div>
  );
}
