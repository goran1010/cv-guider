import type { GuidanceSource } from "@cv-guider/core";
import { useState } from "react";
import { AddNote } from "./AddNote.tsx";
import { OdinProjectCredit } from "./OdinProjectCredit.tsx";
import { SourceCard } from "./SourceCard.tsx";

const hasDefault = ({ resource, linked }: GuidanceSource): boolean =>
  resource.origin === "default-pack" || linked.some(hasDefault);

export function Sources({ sources }: { sources: GuidanceSource[] }) {
  const [addedId, setAddedId] = useState<string>();
  const isOwn = ({ resource }: GuidanceSource) => resource.origin === "user";
  const ownFirst = [
    ...sources.filter(isOwn),
    ...sources.filter((source) => !isOwn(source)),
  ];

  return (
    <section aria-labelledby="sources" className="space-y-3">
      <h2 id="sources" className="text-lg font-semibold">
        Sources
      </h2>
      <p className="max-w-[75ch] text-stone-700">
        Got advice from a mentor, a course or an article? Add it, and the AI
        follows it on your CVs.
      </p>
      <AddNote
        onAdded={({ id }) => {
          setAddedId(id);
        }}
      />
      {ownFirst.length > 0 && (
        <ul className="space-y-3">
          {ownFirst.map((source) => (
            <SourceCard
              key={source.resource.id}
              source={source}
              isNew={source.resource.id === addedId}
            />
          ))}
        </ul>
      )}
      {sources.some(hasDefault) && <OdinProjectCredit />}
    </section>
  );
}
