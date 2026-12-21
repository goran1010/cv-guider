import { defaultPackChanges, type GuidanceSource } from "../../core/index.ts";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";
import { DeleteGuidance } from "./DeleteGuidance.tsx";
import { GroupHeading } from "./GroupHeading.tsx";
import { OdinProjectCredit } from "./OdinProjectCredit.tsx";
import { RestoreDefaults } from "./RestoreDefaults.tsx";
import { SourceCard } from "./SourceCard.tsx";
import type { SourceReader } from "./useSourceReader.ts";

interface DefaultSourcesProps {
  sources: GuidanceSource[];
  reader: SourceReader;
}

// what comes with the app
export function DefaultSources({ sources, reader }: DefaultSourcesProps) {
  const { reworded, switched } = defaultPackChanges(useWorkspace());
  const isChanged = reworded + switched > 0;
  return (
    <section aria-labelledby="default-sources" className="space-y-3">
      <GroupHeading
        id="default-sources"
        title="From The Odin Project"
        action={
          <DeleteGuidance
            things="advice from The Odin Project"
            group={{ sources }}
            note={
              isChanged
                ? "You can bring it back here later, but without your changes to it."
                : "You can bring it back here later."
            }
            offersBackup={isChanged}
          />
        }
      >
        {sources.length === 0
          ? "The guidelines that come with the app aren't here."
          : "Its lessons on getting hired and articles they link. They come with the app, and you can change or turn off all of it."}
      </GroupHeading>
      {sources.length > 0 && (
        <ul className="space-y-3">
          {sources.map((source) => (
            <SourceCard
              key={source.resource.id}
              source={source}
              reader={reader}
            />
          ))}
        </ul>
      )}
      <RestoreDefaults />
      {sources.length > 0 && <OdinProjectCredit />}
    </section>
  );
}
