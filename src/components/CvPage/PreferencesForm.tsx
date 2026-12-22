import { useId } from "react";
import {
  withoutContactDetails,
  type CvDraft,
  type CvPreferences,
} from "../../core/index.ts";
import { SelectField } from "../fields/SelectField.tsx";
import { TextAreaField } from "../fields/TextAreaField.tsx";
import { TextField } from "../fields/TextField.tsx";
import { ContactDetailsNote } from "../sharedComponents/ContactDetailsNote.tsx";
import {
  emptyAsAbsent,
  withOptional,
  type Update,
} from "../../utils/update.ts";
import { useIssues, type IssuePath } from "../../customHooks/useWorkspace.ts";

const LENGTHS: readonly { value: CvPreferences["length"]; label: string }[] = [
  { value: "one-page", label: "One page" },
  { value: "two-pages", label: "Two pages" },
  { value: "auto", label: "Let the AI decide" },
];

const MORE = ["market", "tone", "customInstructions"] as const;

type TextPreference = "targetRole" | "jobDescription" | (typeof MORE)[number];

interface PreferencesFormProps {
  draft: CvDraft;
  updateDraft: Update<CvDraft>;
  // of the draft
  path: IssuePath;
}

export function PreferencesForm({
  draft: { preferences },
  updateDraft,
  path,
}: PreferencesFormProps) {
  const headingId = useId();
  const issues = useIssues();
  const filled = MORE.filter((key) => preferences[key] !== undefined).length;
  const toFix = MORE.reduce(
    (count, key) => count + issues.countUnder([...path, "preferences", key]),
    0,
  );

  function update(recipe: (current: CvPreferences) => CvPreferences) {
    updateDraft((draft) => ({
      ...draft,
      preferences: recipe(draft.preferences),
    }));
  }

  function takeOutContactDetails() {
    update((current) => {
      if (current.jobDescription === undefined) return current;
      return {
        ...current,
        jobDescription: withoutContactDetails(current.jobDescription),
      };
    });
  }

  const textField = (key: TextPreference) => ({
    path: [...path, "preferences", key],
    value: preferences[key],
    onChange: (value: string) => {
      update((current) => withOptional(current, key, emptyAsAbsent(value)));
    },
  });

  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-lg border border-indigo-200 bg-white p-4"
    >
      <div>
        <h3 id={headingId} className="font-semibold">
          What this CV is for
        </h3>
        <p className="mt-1 text-sm text-stone-600">
          Only the AI uses this. None of it is printed on the CV.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <TextField
          label="Target role"
          hint="The job you're after, such as Junior frontend developer."
          {...textField("targetRole")}
        />
        <SelectField
          label="Length"
          path={[...path, "preferences", "length"]}
          value={preferences.length}
          options={LENGTHS}
          onChange={(value) => {
            update((current) => ({ ...current, length: value }));
          }}
        />
      </div>
      <TextAreaField
        label="Job description"
        hint="Paste the job ad. It helps choose and order what you have, never to claim what you don't."
        {...textField("jobDescription")}
      />
      <ContactDetailsNote
        text={preferences.jobDescription ?? ""}
        onTakeOut={takeOutContactDetails}
      />
      <details className="rounded-md border border-stone-200">
        <summary className="px-3 py-2 text-sm font-medium">
          More: country, tone, your own instructions
          {filled > 0 && (
            <span className="ml-2 font-normal text-stone-600">
              <span className="sr-only">, </span>
              {filled} filled in
            </span>
          )}
          {toFix > 0 && (
            <span className="ml-2 rounded-full bg-amber-100 px-2 text-xs text-amber-900">
              <span className="sr-only">, </span>
              {toFix} to fix
            </span>
          )}
        </summary>
        <div className="flex flex-col gap-4 border-t border-stone-200 p-3">
          <TextField
            label="Market"
            hint="Where you're applying, such as UK or Remote, Europe. What's expected of a CV differs by country."
            className="max-w-96"
            {...textField("market")}
          />
          <TextField
            label="Tone"
            hint="How it should sound, such as Plain and direct."
            className="max-w-96"
            {...textField("tone")}
          />
          <TextAreaField
            label="Custom instructions"
            hint="Anything else for this CV only. When it disagrees with the advice, this wins."
            {...textField("customInstructions")}
          />
          <p className="text-sm">
            <span className="font-medium text-stone-800">Language</span>{" "}
            <span className="text-stone-600">
              English. It's the only one for now.
            </span>
          </p>
        </div>
      </details>
    </div>
  );
}
