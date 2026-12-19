import { groupGuidance, shouldOfferDefaultPack } from "@cv-guider/core";
import { PageHeading } from "../../ui/PageHeading.tsx";
import { useWorkspace } from "../../workspace/hooks.ts";
import { DefaultPackOffer } from "./DefaultPackOffer.tsx";
import { OwnGuidelines } from "./OwnGuidelines.tsx";
import { RestoreDefaults } from "./RestoreDefaults.tsx";
import { Sources } from "./Sources.tsx";

export function GuidancePage() {
  const workspace = useWorkspace();
  const { guidelines } = workspace;
  const { sources, withoutSource } = groupGuidance(workspace);
  const on = guidelines.filter(({ enabled }) => enabled).length;

  return (
    <div className="space-y-6">
      <PageHeading title="Guidance">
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

      <Sources sources={sources} />

      {!shouldOfferDefaultPack(workspace) && <RestoreDefaults />}

      <OwnGuidelines guidelines={withoutSource} />
    </div>
  );
}
