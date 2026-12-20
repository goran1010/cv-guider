import { groupGuidance, shouldOfferDefaultPack } from "@cv-guider/core";
import { PageHeading } from "../../ui/PageHeading.tsx";
import { useWorkspace } from "../../workspace/hooks.ts";
import { DefaultPackOffer } from "./DefaultPackOffer.tsx";
import { DefaultSources } from "./DefaultSources.tsx";
import { DeleteGuidance } from "./DeleteGuidance.tsx";
import { OwnGuidelines } from "./OwnGuidelines.tsx";
import { OwnSources } from "./OwnSources.tsx";
import { useSourceReader } from "./use-source-reader.ts";

export function GuidancePage() {
  const workspace = useWorkspace();
  const reader = useSourceReader();
  const { guidelines } = workspace;
  const { sources, withoutSource } = groupGuidance(workspace);
  const on = guidelines.filter(({ enabled }) => enabled).length;
  const from = (origin: "user" | "default-pack") =>
    sources.filter(({ resource }) => resource.origin === origin);

  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <PageHeading
          title="Advice"
          action={
            <DeleteGuidance
              things="advice"
              isShort={false}
              group={{ sources, withoutSource }}
              note="What came from The Odin Project can be brought back later, the rest can't."
            />
          }
        >
          The advice the AI follows when it works on your CVs, and where each
          piece comes from. Only the guidelines that are on reach it: turn off
          what doesn't fit you, or put it in your own words.
        </PageHeading>

        {shouldOfferDefaultPack(workspace) && <DefaultPackOffer />}

        {guidelines.length === 0 ? (
          <p className="text-stone-600">
            No guidelines, so the AI goes by common practice. Write your own
            below.
          </p>
        ) : (
          <p className="font-medium">
            {on} of {guidelines.length} guidelines are on.
          </p>
        )}
      </div>

      <OwnSources sources={from("user")} reader={reader} />
      <OwnGuidelines guidelines={withoutSource} />
      {!shouldOfferDefaultPack(workspace) && (
        <DefaultSources sources={from("default-pack")} reader={reader} />
      )}
    </div>
  );
}
