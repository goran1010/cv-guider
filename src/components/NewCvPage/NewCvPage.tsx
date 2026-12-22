import { useId, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { useAiSettings } from "../../customHooks/useAiSettings.ts";
import { KEY_IS_FREE } from "../../utils/keyCost.ts";
import {
  cvPreferencesSchema,
  nameForNewCv,
  newDraft,
  profileItemNames,
  withoutContactDetails,
} from "../../core/index.ts";
import { FieldFrame, inputClass } from "../fields/FieldFrame.tsx";
import { BackLink } from "../sharedComponents/BackLink.tsx";
import { Button } from "../sharedComponents/Button.tsx";
import { ContactDetailsNote } from "../sharedComponents/ContactDetailsNote.tsx";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";
import type { ButtonVariant } from "../../utils/buttonStyles.ts";
import {
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { AI_TAB } from "../CvPage/useCvTab.ts";
import { NothingForACv } from "../CvsPage/NothingForACv.tsx";

interface StartProps {
  label: string;
  variant: ButtonVariant;
  onStart: () => void;
  children: ReactNode;
}

function Start({ label, variant, onStart, children }: StartProps) {
  const textId = useId();
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-stone-200 bg-white p-4">
      <Button variant={variant} aria-describedby={textId} onClick={onStart}>
        {label}
      </Button>
      <p id={textId} className="text-sm text-stone-600">
        {children}
      </p>
    </div>
  );
}

function NewCv() {
  const store = useWorkspaceStore();
  const { profile } = useWorkspace();
  const navigate = useNavigate();
  const hasKey = useAiSettings() !== null;
  const howId = useId();
  const [targetRole, setTargetRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const jobDescriptionIssues =
    cvPreferencesSchema.shape.jobDescription.safeParse(jobDescription).error
      ?.issues ?? [];

  function create(byHand: boolean) {
    const role = targetRole.trim();
    const job = jobDescription.trim();
    const state = store.getState();
    const taken =
      state.status === "ready"
        ? state.workspace.drafts.map(({ name }) => name)
        : [];
    const draft = newDraft(profile, {
      name: nameForNewCv(role, taken),
      preferences: {
        ...(role === "" ? {} : { targetRole: role }),
        ...(job === "" ? {} : { jobDescription: job }),
      },
    });
    store.update((current) => ({
      ...current,
      drafts: [...current.drafts, draft],
    }));
    // going back from the CV leads to the list, not to making another one
    void navigate(`/cvs/${draft.id}${byHand ? "" : AI_TAB}`, {
      replace: true,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <FieldFrame
        label="Target role"
        hint="The job you're after, such as Junior frontend developer."
      >
        {({ id, describedBy }) => (
          <input
            id={id}
            className={`${inputClass} max-w-96`}
            autoComplete="off"
            value={targetRole}
            aria-describedby={describedBy}
            onChange={(event) => {
              setTargetRole(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      <FieldFrame
        label="Job description"
        hint="If it's for one job, paste the ad. It helps choose and order what you have, never to claim what you don't."
        messages={
          jobDescription.trim() === ""
            ? []
            : jobDescriptionIssues.map(({ message }) => message)
        }
      >
        {({ id, describedBy, invalid }) => (
          <textarea
            id={id}
            rows={5}
            className={`${inputClass} field-sizing-content max-h-96 min-h-28`}
            value={jobDescription}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => {
              setJobDescription(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      <ContactDetailsNote
        text={jobDescription}
        onTakeOut={() => {
          setJobDescription(withoutContactDetails(jobDescription));
        }}
      />
      <section aria-labelledby={howId}>
        <h2 id={howId} className="text-lg font-semibold">
          How do you want to start?
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Start
            label="Write it with AI"
            variant="ai"
            onStart={() => {
              create(false);
            }}
          >
            The AI writes it from your info, after a plan you can agree on
            first. You can change every word afterwards.
            {!hasKey && ` It needs an AI key of your own. ${KEY_IS_FREE}`}
          </Start>
          <Start
            label="Write it myself"
            variant="secondary"
            onStart={() => {
              create(true);
            }}
          >
            It starts with everything in your info. You take out what doesn't
            fit and reword the rest, and the AI can still help later.
          </Start>
        </div>
      </section>
    </div>
  );
}

export function NewCvPage() {
  const { profile } = useWorkspace();
  const isPossible = profileItemNames(profile).size > 0;
  return (
    <>
      <BackLink to="/cvs">All CVs</BackLink>
      <PageHeading title="New CV">
        {isPossible &&
          "What is it for? You can leave this empty and fill it in later."}
      </PageHeading>
      {isPossible ? <NewCv /> : <NothingForACv />}
    </>
  );
}
