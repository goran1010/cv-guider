import { groupGuidance } from "@cv-guider/core";
import { Link } from "react-router";
import { PageHeading } from "../../ui/PageHeading.tsx";
import { Section } from "../../ui/Section.tsx";
import { useWorkspace } from "../../workspace/hooks.ts";
import { GuidelineItem } from "./GuidelineItem.tsx";
import { SourceCard } from "./SourceCard.tsx";

export function GuidancePage() {
  const workspace = useWorkspace();
  const { guidelines } = workspace;
  const { sources, withoutSource } = groupGuidance(workspace);
  const on = guidelines.filter(({ enabled }) => enabled).length;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeading title="Guidance">
        The advice the AI follows when it works on your CVs, and where each
        piece comes from. Only the guidelines that are on reach it: turn off
        what doesn't fit you, or put it in your own words.
      </PageHeading>

      {guidelines.length === 0 ? (
        <p className="text-stone-600">
          No guidelines yet. Load a sample from{" "}
          <Link className="underline" to="/data">
            Your data
          </Link>{" "}
          to see some.
        </p>
      ) : (
        <p className="font-medium">
          {on} of {guidelines.length} guidelines are on.
        </p>
      )}

      {sources.length > 0 && (
        <section aria-labelledby="sources" className="space-y-3">
          <h2 id="sources" className="text-lg font-semibold">
            Sources
          </h2>
          <ul className="space-y-3">
            {sources.map((source) => (
              <SourceCard key={source.resource.id} source={source} />
            ))}
          </ul>
        </section>
      )}

      {withoutSource.length > 0 && (
        <Section title="Your own guidelines">
          <ul className="divide-y divide-stone-100">
            {withoutSource.map((guideline) => (
              <GuidelineItem key={guideline.id} guideline={guideline} />
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
