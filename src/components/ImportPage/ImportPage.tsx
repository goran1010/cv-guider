import { useEffect, useRef, useState, type ReactNode } from "react";
import { takeOutPersonalDetails } from "../../core/index.ts";
import { BackLink } from "../sharedComponents/BackLink.tsx";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";
import { AddedToInfo, type Added } from "./AddedToInfo.tsx";
import { CvText } from "./CvText.tsx";
import { LookItOver } from "./LookItOver.tsx";
import { useImportSession } from "./useImportSession.ts";
import { WhatIsSent } from "./WhatIsSent.tsx";

function ImportPage() {
  const { session, save, forget } = useImportSession();
  const [added, setAdded] = useState<Added[]>();
  const step = added === undefined ? session.kind : "added";

  const area = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    // the button that led here is gone, and the keyboard's place with it
    area.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);

  const { text } = session;
  let content: ReactNode;
  if (added !== undefined) {
    content = <AddedToInfo added={added} />;
  } else if (session.kind === "look-it-over") {
    content = (
      <LookItOver
        found={session.found}
        onAdded={(parts) => {
          setAdded(parts);
          forget();
        }}
        onBack={() => {
          save({ kind: "cv-text", text });
        }}
      />
    );
  } else if (session.kind === "what-is-sent") {
    const { name } = session;
    content = (
      <WhatIsSent
        text={text}
        name={name}
        onName={(next) => {
          save({ kind: "what-is-sent", text, name: next });
        }}
        onFound={(found) => {
          save({ kind: "look-it-over", text, name, found });
        }}
        onBack={() => {
          save({ kind: "cv-text", text });
        }}
      />
    );
  } else {
    content = (
      <CvText
        text={text}
        onChange={(next) => {
          save({ kind: "cv-text", text: next });
        }}
        onNext={() => {
          const { basics } = takeOutPersonalDetails(text);
          save({ kind: "what-is-sent", text, name: basics.name });
        }}
      />
    );
  }

  return (
    <>
      <BackLink to="/profile">Your info</BackLink>
      <PageHeading title="Import your CV">
        Have a CV already, even an old one? The AI sorts it into your info, so
        you don't start from nothing. Nothing is added before you've looked it
        over.
      </PageHeading>
      <div ref={area} tabIndex={-1} className="max-w-3xl outline-none">
        {content}
      </div>
    </>
  );
}

export { ImportPage };
