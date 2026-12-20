import {
  hasOwnGuidance,
  isEmptyProfile,
  restoreDefaultPack,
  type Workspace,
} from "@cv-guider/core";
import type { FixturePersona } from "@cv-guider/core/testing/fixtures.ts";
import { useState } from "react";
import { Button } from "../../ui/Button.tsx";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { Section } from "../../ui/Section.tsx";
import { useWorkspace, useWorkspaceStore } from "../../workspace/hooks.ts";
import { REPLACES_ALL } from "./replaces-all.ts";

const SAMPLES: { persona: FixturePersona; label: string }[] = [
  { persona: "first-developer-job", label: "First developer job" },
  { persona: "self-taught-developer", label: "Self-taught developer" },
  { persona: "graduate", label: "Graduate" },
  { persona: "career-changer", label: "Career changer" },
];

function hasData(workspace: Workspace): boolean {
  return (
    workspace.drafts.length > 0 ||
    hasOwnGuidance(workspace) ||
    !isEmptyProfile(workspace.profile)
  );
}

export function Samples() {
  const store = useWorkspaceStore();
  const workspace = useWorkspace();
  const [sampleFailed, setSampleFailed] = useState(false);

  async function loadSample(persona: FixturePersona) {
    try {
      const { fixtureWorkspace } =
        await import("@cv-guider/core/testing/fixtures.ts");
      store.replace({
        ...restoreDefaultPack(fixtureWorkspace(persona)),
        updatedAt: new Date().toISOString(),
      });
      setSampleFailed(false);
    } catch {
      setSampleFailed(true);
    }
  }

  return (
    <Section id="samples" title="Try a sample">
      <p>
        Load a made-up profile with a CV to see how CVGuider works.{" "}
        {hasData(workspace) && "It replaces your data, so back it up first."}
      </p>
      <div className="flex flex-wrap gap-2">
        {SAMPLES.map(({ persona, label }) =>
          hasData(workspace) ? (
            <ConfirmButton
              key={persona}
              question={`Load the ${label.toLowerCase()}?`}
              note={REPLACES_ALL}
              confirmLabel="Replace my data with it"
              onConfirm={() => void loadSample(persona)}
            >
              {label}
            </ConfirmButton>
          ) : (
            <Button key={persona} onClick={() => void loadSample(persona)}>
              {label}
            </Button>
          ),
        )}
      </div>
      {sampleFailed && (
        <Notice tone="warning">
          The sample couldn't be loaded. Reload the page and try again.
        </Notice>
      )}
    </Section>
  );
}
