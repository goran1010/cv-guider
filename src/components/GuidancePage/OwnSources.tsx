import { useState } from "react";
import type { GuidanceSource } from "../../core/index.ts";
import { AddSource } from "./AddSource.tsx";
import { DeleteGuidance } from "./DeleteGuidance.tsx";
import { GroupHeading } from "./GroupHeading.tsx";
import { showSource } from "./utils/showSource.ts";
import { SourceCard } from "./SourceCard.tsx";
import type { SourceReader } from "./useSourceReader.ts";

interface OwnSourcesProps {
  sources: GuidanceSource[];
  reader: SourceReader;
}

export function OwnSources({ sources, reader }: OwnSourcesProps) {
  const [addedId, setAddedId] = useState<string>();
  return (
    <section aria-labelledby="own-sources" className="space-y-3">
      <GroupHeading
        id="own-sources"
        title="Your sources"
        action={<DeleteGuidance things="your sources" group={{ sources }} />}
      >
        Got advice from a mentor, a course or an article? Add it, and the AI
        follows it on your CVs.
      </GroupHeading>
      <AddSource reader={reader} onAdded={setAddedId} onShow={showSource} />
      <p role="status" className="sr-only">
        {reader.announcement}
      </p>
      {sources.length > 0 && (
        <ul className="space-y-3">
          {sources.map((source) => (
            <SourceCard
              key={source.resource.id}
              source={source}
              reader={reader}
              isNew={source.resource.id === addedId}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
