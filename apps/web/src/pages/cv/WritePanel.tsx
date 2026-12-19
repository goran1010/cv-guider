import {
  duplicateDraft,
  generate,
  hasSameContent,
  inputIssue,
  isUntouched,
  withWrittenContent,
  type CvDraft,
} from "@cv-guider/core";
import { useState } from "react";
import { Link } from "react-router";
import { AiRun } from "../../ai/AiRun.tsx";
import { formatTimestamp } from "../../format.ts";
import { Notice } from "../../ui/Notice.tsx";
import { Section } from "../../ui/Section.tsx";
import { useWorkspace, useWorkspaceStore } from "../../workspace/hooks.ts";
import { counted, theCounted } from "./counted.ts";
import { GuidelineList } from "./GuidelineList.tsx";
import { useAiInputProblems } from "./use-ai-input-problems.ts";

const LIST = new Intl.ListFormat("en");

function WhatItGoesBy({ approach }: Pick<CvDraft, "approach">) {
  const { guidelines } = useWorkspace();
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
      <p className="text-sm">
        The AI writes the headline, the summary and the sections from{" "}
        {LIST.format(sources)}. You can change all of it afterwards.
      </p>
      {pending > 0 && (
        <p className="text-sm">
          {counted(pending, "recommendation")} in the approach{" "}
          {pending === 1 ? "is" : "are"} still open and won't count.
        </p>
      )}
    </>
  );
}

function Record({
  writtenBy: { at, recommendations, guidelineIds },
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
  const written = `Written by the AI on ${formatTimestamp(at)}`;
  if (wentBy.length === 0) return <p className="text-sm">{written}.</p>;
  return (
    <details className="text-sm text-stone-600">
      <summary>
        {written}, going by {LIST.format(wentBy)}
      </summary>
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

interface WritePanelProps {
  draft: CvDraft;
  draftIndex: number;
}

export function WritePanel({ draft, draftIndex }: WritePanelProps) {
  const store = useWorkspaceStore();
  const { profile, guidelines } = useWorkspace();
  const problems = useAiInputProblems(draftIndex);
  const [copy, setCopy] = useState<CvDraft | null>(null);
  const { preferences, approach, writtenBy } = draft;
  // an approach lists these among its questions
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
    const kept =
      keepCopy || !hasSameContent(current, before)
        ? duplicateDraft(current)
        : null;
    store.update((workspace) => ({
      ...workspace,
      drafts: workspace.drafts.flatMap((entry) =>
        entry.id === current.id
          ? [withWrittenContent(entry, written), ...(kept ? [kept] : [])]
          : [entry],
      ),
    }));
    setCopy(kept);
  }

  return (
    <Section title="Write with AI">
      <WhatItGoesBy approach={approach} />
      {writtenBy !== undefined && <Record writtenBy={writtenBy} />}
      {requests.map((request) => (
        <Notice key={request}>{request}</Notice>
      ))}
      {copy !== null && (
        <Notice>
          What was here is kept as{" "}
          <Link className="underline" to={`/cvs/${copy.id}`}>
            {copy.name}
          </Link>
          .
        </Notice>
      )}
      <AiRun
        label="Write this CV"
        confirm={
          isUntouched(draft, profile)
            ? undefined
            : {
                question: "Write over this CV?",
                note: "This replaces the headline, the summary and all sections.",
                label: "Write over it",
                alternativeLabel: "Keep a copy, then write over it",
              }
        }
        problems={problems}
        warning={({ provider }) =>
          inputIssue(provider, { profile, guidelines, preferences })?.message
        }
        work={async (client, signal) => ({
          before: draft,
          written: (
            await generate(client, { profile, guidelines, draft }, { signal })
          ).draft,
        })}
        onDone={replaceContent}
      />
    </Section>
  );
}
