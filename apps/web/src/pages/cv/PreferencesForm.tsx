import type { CvDraft, CvPreferences } from "@cv-guider/core";
import { useState } from "react";
import { SelectField } from "../../fields/SelectField.tsx";
import { TextAreaField } from "../../fields/TextAreaField.tsx";
import { TextField } from "../../fields/TextField.tsx";
import {
  emptyAsAbsent,
  withOptional,
  type Update,
} from "../../fields/update.ts";
import { Fold } from "../../ui/Fold.tsx";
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
  draft: CvDraft;
  updateDraft: Update<CvDraft>;
  // of the draft
  path: IssuePath;
}

export function PreferencesForm({
  draft: { name, preferences },
  updateDraft,
  path,
}: PreferencesFormProps) {
  const [open, setOpen] = useState(false);
  const issues = useIssues();
  const toFix =
    issues.countUnder([...path, "name"]) +
    issues.countUnder([...path, "preferences"]);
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
    path: [...path, "preferences", key],
    value: preferences[key],
    onChange: (value: string) => {
      update((current) => withOptional(current, key, emptyAsAbsent(value)));
    },
  });

  return (
    <Fold
      title="What this CV is for"
      inShort={
        <>
          <span className="text-sm text-stone-500">
            {role === undefined || role === "" ? "No target role yet" : role},{" "}
            {inSummary}
          </span>
          {toFix > 0 && (
            <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900">
              {toFix} to fix
            </span>
          )}
        </>
      }
      open={open}
      onToggle={setOpen}
    >
      <p className="text-sm text-stone-600">
        None of this is printed on the CV. The AI follows it when it writes.
      </p>
      <TextField
        label="Name of this CV"
        required
        hint="For telling your CVs apart."
        path={[...path, "name"]}
        value={name}
        className="max-w-96"
        onChange={(value) => {
          updateDraft((draft) => ({ ...draft, name: value }));
        }}
      />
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
        path={[...path, "preferences", "length"]}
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
    </Fold>
  );
}
