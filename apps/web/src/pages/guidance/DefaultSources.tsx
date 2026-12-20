import type { GuidanceSource } from "@cv-guider/core";
import { OdinProjectCredit } from "./OdinProjectCredit.tsx";
import { RestoreDefaults } from "./RestoreDefaults.tsx";
import { SourceCard } from "./SourceCard.tsx";
import type { SourceReader } from "./use-source-reader.ts";

interface DefaultSourcesProps {
  sources: GuidanceSource[];
  reader: SourceReader;
}

// what comes with the app
export function DefaultSources({ sources, reader }: DefaultSourcesProps) {
  return (
    <section aria-labelledby="default-sources" className="space-y-3">
      <div>
        <h2 id="default-sources" className="text-lg font-semibold">
          From The Odin Project
        </h2>
        <p className="mt-1 max-w-[75ch] text-stone-700">
          {sources.length === 0
            ? "The guidelines that come with the app aren't here."
            : "Its lessons on getting hired and articles they link. They come with the app, and you can change or turn off all of it."}
        </p>
      </div>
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
