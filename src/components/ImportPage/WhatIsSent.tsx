import { AiRun } from "../ai/AiRun.tsx";
import { useAiSettings } from "../../customHooks/useAiSettings.ts";
import {
  cvTextIssue,
  importCv,
  PROVIDERS,
  takeOutPersonalDetails,
  type CvToImport,
  type ImportedCv,
} from "../../core/index.ts";
import { FieldFrame, inputClass } from "../fields/FieldFrame.tsx";
import { Button } from "../sharedComponents/Button.tsx";
import { Section } from "../sharedComponents/Section.tsx";

interface StaysHereProps {
  cv: CvToImport;
}

function StaysHere({ cv }: StaysHereProps) {
  const { basics, heldBack } = cv;
  const details = [
    { label: "Email", value: basics.email ?? "" },
    { label: "Phone", value: basics.phone ?? "" },
    { label: "Location", value: basics.location ?? "" },
    { label: "Links", value: basics.links.map(({ url }) => url).join("\n") },
    { label: "Also left out", value: heldBack.join("\n") },
  ].filter(({ value }) => value !== "");
  if (details.length === 0) return null;
  return (
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
      {details.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="font-medium text-stone-800 max-sm:mt-1">{label}</dt>
          <dd className="min-w-0 break-words whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface WhatIsSentProps {
  text: string;
  name: string;
  onName: (name: string) => void;
  onFound: (found: ImportedCv) => void;
  onBack: () => void;
}

function WhatIsSent({ text, name, onName, onFound, onBack }: WhatIsSentProps) {
  const settings = useAiSettings();
  const cv = takeOutPersonalDetails(text, name);
  const provider =
    settings === null ? "the AI" : PROVIDERS[settings.provider].name;

  return (
    <Section title="2. What the AI gets">
      <p>
        Your name and how to reach you stay here: the app takes them out of the
        text and puts them into your info itself.
      </p>
      <FieldFrame
        label="Full name"
        required
        hint={
          name.trim() === ""
            ? "No name was found. Write it here, so the app can take it out of the text."
            : "The app takes this out wherever it's written."
        }
      >
        {({ id, describedBy }) => (
          <input
            id={id}
            type="text"
            autoComplete="off"
            className={`${inputClass} max-w-96`}
            value={name}
            aria-describedby={describedBy}
            onChange={(event) => {
              onName(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      <StaysHere cv={cv} />
      <h3 className="pt-2 font-medium text-stone-900">
        The text that goes to {provider}
      </h3>
      <p className="text-sm">
        The app goes by how things look and can miss some, such as the name of
        somebody who can recommend you. If there's more that shouldn't be sent,
        change the text.
        {settings?.provider === "gemini" &&
          " On its free plan Google uses what it gets to improve its products, except for people in the EEA, Switzerland and the UK."}
      </p>
      {/* the keyboard scrolls it once it's focused */}
      <div
        role="region"
        aria-label={`The text that goes to ${provider}`}
        tabIndex={0}
        className="max-h-80 overflow-y-auto rounded-md border border-stone-200 bg-stone-50 p-3 text-sm break-words whitespace-pre-wrap"
      >
        {cv.text === "" ? "Nothing is left to send." : cv.text}
      </div>
      <AiRun
        label="Sort it with AI"
        disabled={cv.text === ""}
        work={(client, signal) => importCv(client, cv, { signal })}
        onDone={({ profile, leftOver, notInText }) => {
          onFound({ profile, leftOver, notInText });
        }}
        warning={({ provider: to }) => cvTextIssue(to, cv.text) ?? undefined}
        howToShorten="Import it in parts: go back and leave only some of the text."
      />
      {settings === null && (
        <p className="text-sm">
          The text of your CV stays in this tab while you get one.
        </p>
      )}
      <Button variant="quiet" onClick={onBack}>
        Change the text
      </Button>
    </Section>
  );
}

export { WhatIsSent };
