import {
  reviseSection,
  type CvDraft,
  type CvPreferences,
  type DraftSection,
  type Profile,
} from "@cv-guider/core";
import { useState } from "react";
import { AiRun } from "../../ai/AiRun.tsx";
import { FieldFrame, inputClass } from "../../fields/FieldFrame.tsx";
import { Button } from "../../ui/Button.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { useWorkspace } from "../../workspace/hooks.ts";
import { PROFILE_SECTION_NAMES } from "./profile-section-names.ts";
import { ProfileLink } from "./ProfileLink.tsx";
import { RevisionReview, type Revision } from "./RevisionReview.tsx";
import { hasSameEntries } from "./section-entries.ts";
import { useAiInputProblems } from "./use-ai-input-problems.ts";

const LONGEST_INSTRUCTION = 500;

function suggestions(
  { kind }: DraftSection,
  { jobDescription, targetRole }: CvPreferences,
): string[] {
  const aim =
    jobDescription !== undefined
      ? "the job description"
      : targetRole !== undefined
        ? "the target role"
        : undefined;
  if (kind === "skills") {
    return [`Keep only what fits ${aim ?? "the rest of this CV"}`];
  }
  return [
    "Make it shorter",
    "Use plainer words",
    ...(aim === undefined ? [] : [`Put what fits ${aim} first`]),
  ];
}

interface RevisePanelProps {
  draft: CvDraft;
  draftIndex: number;
  section: DraftSection;
  title: string;
  profile: Profile;
  onApply: (revised: DraftSection) => void;
}

export function RevisePanel(props: RevisePanelProps) {
  const [state, setState] = useState<"closed" | "open" | "applied">("closed");
  if (state === "open") {
    return (
      <OpenPanel
        {...props}
        onApply={(revised) => {
          props.onApply(revised);
          setState("applied");
        }}
        onClose={() => {
          setState("closed");
        }}
      />
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        aria-label={`Change with AI: ${props.title}`}
        autoFocus={state === "applied"}
        onClick={() => {
          setState("open");
        }}
      >
        Change with AI
      </Button>
      {state === "applied" && (
        <p role="status" className="text-sm text-stone-600">
          Applied. You can still change every word.
        </p>
      )}
    </div>
  );
}

function OpenPanel({
  draft: { preferences },
  draftIndex,
  section,
  title,
  profile,
  onApply,
  onClose,
}: RevisePanelProps & { onClose: () => void }) {
  const { guidelines } = useWorkspace();
  const problems = useAiInputProblems(draftIndex);
  const [instruction, setInstruction] = useState("");
  const [revision, setRevision] = useState<Revision | null>(null);
  const isBlank = instruction.trim() === "";

  if (
    revision !== null &&
    !hasSameEntries(revision.before, revision.result.section)
  ) {
    return (
      <RevisionReview
        revision={revision}
        current={section}
        title={title}
        profile={profile}
        onApply={() => {
          onApply(revision.result.section);
        }}
        onDiscard={() => {
          setRevision(null);
        }}
      />
    );
  }
  return (
    <div
      role="group"
      aria-label={`Change ${title} with AI`}
      className="flex flex-col gap-3 rounded-md border border-stone-300 bg-white p-3"
    >
      <FieldFrame
        label="What should change?"
        hint="For this section only. You see the result before it replaces anything."
        required
      >
        {({ id, describedBy }) => (
          <textarea
            id={id}
            rows={2}
            autoFocus
            maxLength={LONGEST_INSTRUCTION}
            className={`${inputClass} field-sizing-content max-h-60 min-h-14`}
            value={instruction}
            aria-describedby={describedBy}
            onChange={(event) => {
              setInstruction(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      <p className="text-xs text-stone-600">
        It only uses what your profile says. If you have something new to tell,
        such as a number or a tool, add it to{" "}
        <ProfileLink kind={section.kind}>
          {PROFILE_SECTION_NAMES[section.kind]} in your profile
        </ProfileLink>{" "}
        first.
      </p>
      <div className="flex flex-wrap gap-2">
        {suggestions(section, preferences).map((suggestion) => (
          <Button
            key={suggestion}
            variant="quiet"
            className="border border-dashed border-stone-300"
            onClick={() => {
              setInstruction(suggestion);
            }}
          >
            {suggestion}
          </Button>
        ))}
      </div>
      {revision !== null && (
        <Notice tone="warning">
          {revision.result.notFollowed ??
            "The AI left the section as it is. Try saying what should change in other words."}
        </Notice>
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AiRun
          label="Suggest a change"
          disabled={isBlank}
          problems={problems}
          work={async (client, signal) => ({
            before: section,
            result: await reviseSection(
              client,
              {
                profile,
                guidelines,
                preferences,
                section,
                instruction: instruction.trim(),
              },
              { signal },
            ),
          })}
          onDone={setRevision}
        />
        <Button variant="quiet" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
