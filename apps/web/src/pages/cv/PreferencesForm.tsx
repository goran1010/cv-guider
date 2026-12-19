import type { CvDraft, CvPreferences } from "@cv-guider/core";
import { SelectField } from "../../fields/SelectField.tsx";
import { TextAreaField } from "../../fields/TextAreaField.tsx";
import { TextField } from "../../fields/TextField.tsx";
import {
  emptyAsAbsent,
  withOptional,
  type Update,
} from "../../fields/update.ts";
import { useIssues, type IssuePath } from "../../workspace/hooks.ts";

const LENGTHS: readonly {
  value: CvPreferences["length"];
  label: string;
  inSummary: string;
}[] = [
  { value: "one-page", label: "One page", inSummary: "one page" },
  { value: "two-pages", label: "Two pages", inSummary: "two pages" },
  { value: "auto", label: "Let the AI decide", inSummary: "any length" },
];

type TextPreference =
  "targetRole" | "jobDescription" | "market" | "tone" | "customInstructions";

interface PreferencesFormProps {
  preferences: CvPreferences;
  updateDraft: Update<CvDraft>;
  path: IssuePath;
}

export function PreferencesForm({
  preferences,
  updateDraft,
  path,
}: PreferencesFormProps) {
  const toFix = useIssues().countUnder(path);
  const { length, targetRole } = preferences;
  const role = targetRole?.trim();
  const inSummary = LENGTHS.find(({ value }) => value === length)?.inSummary;

  function update(recipe: (current: CvPreferences) => CvPreferences) {
    updateDraft((draft) => ({
      ...draft,
      preferences: recipe(draft.preferences),
    }));
  }

  const textField = (key: TextPreference) => ({
    path: [...path, key],
    value: preferences[key],
    onChange: (value: string) => {
      update((current) => withOptional(current, key, emptyAsAbsent(value)));
    },
  });

  return (
    <details className="group rounded-lg border border-stone-200 bg-white">
      <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3">
        <span
          aria-hidden="true"
          className="inline-block text-stone-400 transition-transform group-open:rotate-90"
        >
          ▸
        </span>
        <h2 className="text-lg font-semibold">What this CV is for</h2>
        <span className="text-sm text-stone-500">
          {role === undefined || role === "" ? "No target role yet" : role},{" "}
          {inSummary}
        </span>
        {toFix > 0 && (
          <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900">
            {toFix} to fix
          </span>
        )}
      </summary>
      <div className="flex flex-col gap-4 border-t border-stone-200 p-4">
        <p className="text-sm text-stone-600">
          The AI follows this when it writes. None of it is printed on the CV.
        </p>
        <TextField
          label="Target role"
          hint="The job you're after, such as Junior frontend developer."
          className="max-w-96"
          {...textField("targetRole")}
        />
        <TextAreaField
          label="Job description"
          hint="Paste the job ad. It helps choose and order what you have, never to claim what you don't."
          {...textField("jobDescription")}
        />
        <TextField
          label="Market"
          hint="Where you're applying, such as UK or Remote, Europe. What's expected of a CV differs by country."
          className="max-w-96"
          {...textField("market")}
        />
        <SelectField
          label="Length"
          path={[...path, "length"]}
          value={length}
          options={LENGTHS}
          onChange={(value) => {
            update((current) => ({ ...current, length: value }));
          }}
        />
        <TextField
          label="Tone"
          hint="How it should sound, such as Plain and direct."
          className="max-w-96"
          {...textField("tone")}
        />
        <TextAreaField
          label="Custom instructions"
          hint="Anything else for this CV only. When it disagrees with your guidance, this wins."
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
  );
}
