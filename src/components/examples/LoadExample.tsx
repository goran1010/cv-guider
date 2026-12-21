import { useState } from "react";
import { useNavigate } from "react-router";
import { restoreDefaultPack } from "../../core/index.ts";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import {
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { ConfirmWithBackup } from "../sharedComponents/ConfirmWithBackup.tsx";
import type { Example } from "./utils/examples.ts";
import { EXAMPLE_TIME, hasOwnData, isExample } from "./utils/ownData.ts";

// puts a made-up person in the place of what's there, and opens their CV
export function LoadExample({ persona, label }: Example) {
  const store = useWorkspaceStore();
  const workspace = useWorkspace();
  const navigate = useNavigate();
  const [hasFailed, setHasFailed] = useState(false);

  async function load() {
    try {
      const { fixtureWorkspace } =
        await import("../../core/testing/fixtures.ts");
      const example = restoreDefaultPack(fixtureWorkspace(persona));
      store.replace({ ...example, updatedAt: EXAMPLE_TIME });
      const [draft] = example.drafts;
      if (draft !== undefined) await navigate(`/cvs/${draft.id}`);
    } catch {
      setHasFailed(true);
    }
  }

  const name = `Try it out: ${label}`;
  return (
    <>
      {hasOwnData(workspace) ? (
        <ConfirmWithBackup
          aria-label={name}
          question="Replace everything you have here?"
          note="This example takes the place of your info, your CVs and your advice, which can't be undone. With a backup you can bring them back from Settings."
          confirmLabel="Yes, replace it all"
          onConfirm={() => void load()}
        >
          Try it out
        </ConfirmWithBackup>
      ) : (
        <ConfirmButton
          aria-label={name}
          question="Fill the app with placeholder data?"
          note={
            <>
              <p>
                Placeholder data of a made-up person goes into Your info, Advice
                and CVs, so that you can click around.{" "}
                {isExample(workspace)
                  ? "It takes the place of the example that's there."
                  : "You have nothing there yet, so nothing is lost."}
              </p>
              <p>
                To start with your own afterwards, choose "Reset everything" in
                Settings.
              </p>
            </>
          }
          confirmLabel="Fill it in"
          confirmVariant="primary"
          onConfirm={() => void load()}
        >
          Try it out
        </ConfirmButton>
      )}
      {hasFailed && (
        <Notice tone="warning">
          The example couldn't be loaded. Reload the page and try again.
        </Notice>
      )}
    </>
  );
}
