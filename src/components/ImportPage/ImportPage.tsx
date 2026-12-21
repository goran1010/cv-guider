import { useEffect, useRef, useState } from "react";
import { takeOutPersonalDetails } from "../../core/index.ts";
import { BackLink } from "../sharedComponents/BackLink.tsx";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";
import { AddedToInfo, type Added } from "./AddedToInfo.tsx";
import { CvText } from "./CvText.tsx";
import { useImportSession } from "./utils/importSession.ts";
import { LookItOver } from "./LookItOver.tsx";
import { WhatIsSent } from "./WhatIsSent.tsx";

export function ImportPage() {
  const { session, save, forget } = useImportSession();
  const [added, setAdded] = useState<Added[]>();
  const { text, name, found } = session;
  const step =
    added !== undefined
      ? "added"
      : found !== undefined
        ? "look it over"
        : name !== undefined
          ? "what is sent"
          : "text";

  const area = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    // the button that led here is gone, and the keyboard's place with it
    area.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);

  return (
    <>
      <BackLink to="/profile">Your info</BackLink>
      <PageHeading title="Import your CV">
        Have a CV already, even an old one? The AI sorts it into your info, so
        you don't start from nothing. Nothing is added before you've looked it
        over.
      </PageHeading>
      <div ref={area} tabIndex={-1} className="max-w-3xl outline-none">
        {added !== undefined ? (
          <AddedToInfo added={added} />
        ) : found !== undefined ? (
          <LookItOver
            found={found}
            onAdded={(parts) => {
              setAdded(parts);
              forget();
            }}
            onBack={() => {
              save({ text });
            }}
          />
        ) : name !== undefined ? (
          <WhatIsSent
            text={text}
            name={name}
            onName={(next) => {
              save({ text, name: next });
            }}
            onFound={(next) => {
              save({ text, name, found: next });
            }}
            onBack={() => {
              save({ text });
            }}
          />
        ) : (
          <CvText
            text={text}
            onChange={(next) => {
              save({ text: next });
            }}
            onNext={() => {
              const { basics } = takeOutPersonalDetails(text);
              save({ text, name: basics.name });
            }}
          />
        )}
      </div>
    </>
  );
}
