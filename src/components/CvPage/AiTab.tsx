import { useEffect, useId, useRef, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router";
import type { CvDraft, DraftSection, Profile } from "../../core/index.ts";
import { FieldFrame, inputClass } from "../fields/FieldFrame.tsx";
import { withOptional, type Update } from "../../utils/update.ts";
import type { IssuePath } from "../../customHooks/useWorkspace.ts";
import { INTRO_PART, revisableSections } from "./utils/cvParts.ts";
import { PreferencesForm } from "./PreferencesForm.tsx";
import { ReviseIntro } from "./ReviseIntro.tsx";
import { RevisePanel } from "./RevisePanel.tsx";
import { isAsking } from "./useCvTab.ts";
import { WriteWithAi } from "./WriteWithAi.tsx";

type Job = "whole" | "part";

const JOBS: { job: Job; label: string; text: string }[] = [
  {
    job: "whole",
    label: "Write the whole CV",
    text: "From your info, for the role or the job you're after",
  },
  {
    job: "part",
    label: "Change one part",
    text: "Shorter, clearer or from another angle",
  },
];

interface JobChoiceProps {
  job: Job;
  onChoose: (job: Job) => void;
}

function JobChoice({ job: chosen, onChoose }: JobChoiceProps) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id}>
      <h2 id={id} className="text-lg font-semibold">
        What should the AI do?
      </h2>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {JOBS.map(({ job, label, text }) => (
          <label
            key={job}
            className="flex gap-2 rounded-md border border-indigo-200 bg-white p-3 text-sm has-checked:border-indigo-700 has-checked:ring-1 has-checked:ring-indigo-700"
          >
            <input
              type="radio"
              name={id}
              className="mt-0.5 self-start accent-indigo-700"
              checked={job === chosen}
              aria-label={label}
              aria-describedby={`${id}-${job}`}
              onChange={() => {
                onChoose(job);
              }}
            />
            <span>
              <span className="block font-medium">{label}</span>
              <span id={`${id}-${job}`} className="text-stone-600">
                {text}
              </span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

interface PartBoxProps {
  isOpen: boolean;
  children: ReactNode;
}

// one part's request to the AI, hidden while another part is picked
function PartBox({ isOpen, children }: PartBoxProps) {
  const box = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const isAsked = isOpen && isAsking(location.state);

  useEffect(() => {
    if (!isAsked) return;
    // without a field there's a suggestion to decide on
    (box.current?.querySelector("textarea") ?? box.current)?.focus();
  }, [isAsked, location.key]);

  return (
    <div ref={box} hidden={!isOpen} tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
}

interface AiTabProps {
  draft: CvDraft;
  draftIndex: number;
  updateDraft: Update<CvDraft>;
  profile: Profile;
  path: IssuePath;
  // what it wrote the last time it wrote the whole CV, until that's decided on
  suggestion: ReactNode;
  onWritten: () => void;
}

// Everything the AI does on a CV, with the settings only it uses. What it's asked to do is
// in the address. The rest stays on the page, hidden, so it keeps what's been typed and
// suggested there.
export function AiTab({
  draft,
  draftIndex,
  updateDraft,
  profile,
  path,
  suggestion,
  onWritten,
}: AiTabProps) {
  const [params, setParams] = useSearchParams();
  const sections = revisableSections(draft, profile);
  const parts = [INTRO_PART, ...sections];
  const asked = params.get("part");
  const job: Job = asked === null ? "whole" : "part";
  const part = parts.find(({ id }) => id === asked)?.id ?? INTRO_PART.id;

  function choosePart(id: string | null) {
    setParams(
      (current) => {
        if (id === null) current.delete("part");
        else current.set("part", id);
        return current;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  const shared = { draft, draftIndex, profile };
  return (
    <>
      {suggestion}
      <div>
        <JobChoice
          job={job}
          onChoose={(chosen) => {
            choosePart(chosen === "whole" ? null : INTRO_PART.id);
          }}
        />
        <p className="mt-2 max-w-[75ch] text-sm text-stone-700">
          You see what it wrote first. Your CV stays as it is until you use it.
        </p>
      </div>
      <div hidden={job !== "whole"} className="flex flex-col gap-4">
        <PreferencesForm draft={draft} updateDraft={updateDraft} path={path} />
        <WriteWithAi
          draft={draft}
          draftIndex={draftIndex}
          updateDraft={updateDraft}
          onWritten={onWritten}
        />
      </div>
      <div
        hidden={job !== "part"}
        className="flex flex-col gap-4 rounded-lg border border-indigo-200 bg-white p-4"
      >
        <FieldFrame label="Which part?" required>
          {({ id }) => (
            <select
              id={id}
              className={`${inputClass} max-w-80`}
              value={part}
              onChange={(event) => {
                choosePart(event.currentTarget.value);
              }}
            >
              {parts.map(({ id: value, title }) => (
                <option key={value} value={value}>
                  {title}
                </option>
              ))}
            </select>
          )}
        </FieldFrame>
        <PartBox isOpen={part === INTRO_PART.id}>
          <ReviseIntro
            {...shared}
            updateDraft={updateDraft}
            title={INTRO_PART.title}
          />
        </PartBox>
        {sections.map(({ id, title, section, index }) => (
          <PartBox key={id} isOpen={part === id}>
            <RevisePanel
              {...shared}
              section={section}
              title={title}
              onApply={(revised: DraftSection) => {
                updateDraft((current) => ({
                  ...current,
                  sections: current.sections.map((entry, at) =>
                    at === index
                      ? withOptional(revised, "title", entry.title)
                      : entry,
                  ),
                }));
              }}
            />
          </PartBox>
        ))}
      </div>
    </>
  );
}
