import { restoreDefaultPack } from "@cv-guider/core";
import { useState } from "react";
import { useNavigate } from "react-router";
import { downloadBackup } from "../../backup.ts";
import { Button } from "../../ui/Button.tsx";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { useWorkspace, useWorkspaceStore } from "../../workspace/hooks.ts";
import type { Example } from "./examples.ts";
import { hasData } from "./has-data.ts";

// puts a made-up person in the place of what's there, and opens their CV
export function LoadExample({ persona, label }: Example) {
  const store = useWorkspaceStore();
  const workspace = useWorkspace();
  const navigate = useNavigate();
  const [hasFailed, setHasFailed] = useState(false);

  async function load() {
    try {
      const { fixtureWorkspace } =
        await import("@cv-guider/core/testing/fixtures.ts");
      const example = restoreDefaultPack(fixtureWorkspace(persona));
      store.replace({ ...example, updatedAt: new Date().toISOString() });
      const [draft] = example.drafts;
      if (draft !== undefined) await navigate(`/cvs/${draft.id}`);
    } catch {
      setHasFailed(true);
    }
  }

  const name = `Try it out: ${label}`;
  return (
    <>
      {hasData(workspace) ? (
        <ConfirmButton
          aria-label={name}
          question="Replace everything you have here?"
          note="This example takes the place of your info, your CVs and your advice, which can't be undone. With a backup you can bring them back from Settings."
          confirmLabel="Replace without a backup"
          onConfirm={() => void load()}
          alternative={{
            label: "Download a backup, then replace",
            onConfirm: () => {
              downloadBackup(workspace);
              void load();
            },
          }}
        >
          Try it out
        </ConfirmButton>
      ) : (
        <Button aria-label={name} onClick={() => void load()}>
          Try it out
        </Button>
      )}
      {hasFailed && (
        <Notice tone="warning">
          The example couldn't be loaded. Reload the page and try again.
        </Notice>
      )}
    </>
  );
}
