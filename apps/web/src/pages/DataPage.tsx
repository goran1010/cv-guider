import {
  WORKSPACE_SCHEMA_VERSION,
  hasOwnGuidance,
  isEmptyProfile,
  readWorkspace,
  restoreDefaultPack,
  type Workspace,
} from "@cv-guider/core";
import type { FixturePersona } from "@cv-guider/core/testing/fixtures.ts";
import { useState } from "react";
import { Link } from "react-router";
import { downloadFile, localDate } from "../files.ts";
import { formatTimestamp } from "../format.ts";
import { Button } from "../ui/Button.tsx";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { Notice } from "../ui/Notice.tsx";
import { PageHeading } from "../ui/PageHeading.tsx";
import { Section } from "../ui/Section.tsx";
import { useAiSettingsStore } from "../ai/hooks.ts";
import { useWorkspace, useWorkspaceStore } from "../workspace/hooks.ts";

const REPLACES =
  "It takes the place of everything you have here, which can't be undone.";

const SAMPLES: { persona: FixturePersona; label: string }[] = [
  { persona: "first-developer-job", label: "First developer job" },
  { persona: "self-taught-developer", label: "Self-taught developer" },
  { persona: "graduate", label: "Graduate" },
  { persona: "career-changer", label: "Career changer" },
];

type Restore =
  | { step: "idle" }
  | { step: "failed"; message: string }
  | { step: "confirm"; workspace: Workspace; issueCount: number }
  | { step: "done" };

function hasData(workspace: Workspace): boolean {
  return (
    workspace.drafts.length > 0 ||
    hasOwnGuidance(workspace) ||
    !isEmptyProfile(workspace.profile)
  );
}

function summarize(workspace: Workspace): string {
  const name = workspace.profile.basics.name.trim() || "no name yet";
  const cvs = workspace.drafts.length;
  return `Profile of ${name}, ${String(cvs)} ${cvs === 1 ? "CV" : "CVs"}, saved ${formatTimestamp(workspace.updatedAt)}.`;
}

function isNewerVersion(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "schemaVersion" in value &&
    typeof value.schemaVersion === "number" &&
    value.schemaVersion > WORKSPACE_SCHEMA_VERSION
  );
}

async function readBackup(file: File): Promise<Restore> {
  let value: unknown;
  try {
    value = JSON.parse(await file.text());
  } catch {
    return { step: "failed", message: "This file isn't a CVGuider backup." };
  }
  if (isNewerVersion(value)) {
    return {
      step: "failed",
      message:
        "This backup was made by a newer version of CVGuider. Reload the page to get it, then try again.",
    };
  }
  const result = readWorkspace(value);
  return result.readable
    ? {
        step: "confirm",
        workspace: result.workspace,
        issueCount: result.issues.length,
      }
    : { step: "failed", message: "This file isn't a CVGuider backup." };
}

export function DataPage() {
  const store = useWorkspaceStore();
  const aiSettingsStore = useAiSettingsStore();
  const workspace = useWorkspace();
  const [restore, setRestore] = useState<Restore>({ step: "idle" });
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
    <div className="space-y-6">
      <PageHeading title="Your data">
        Everything you enter is saved in this browser and nowhere else. Clearing
        the browser's site data deletes it, so keep a backup.
      </PageHeading>

      <Section title="Back up">
        <p>
          A backup is one file with your profile, CVs and guidance, but not your
          AI key. Keep it somewhere safe, or restore it in another browser.
        </p>
        <p className="text-sm text-stone-500">{summarize(workspace)}</p>
        <Button
          variant="primary"
          onClick={() => {
            downloadFile(
              `cv-guider-backup-${localDate(new Date())}.json`,
              JSON.stringify(workspace, null, 2),
              "application/json",
            );
          }}
        >
          Download a backup
        </Button>
      </Section>

      <Section title="Restore a backup">
        <p>Replaces everything here with the backup's contents.</p>
        <label className="block text-sm">
          <span className="sr-only">Backup file</span>
          <input
            type="file"
            accept=".json,application/json"
            className="text-sm file:mr-3 file:rounded-md file:border file:border-stone-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium hover:file:bg-stone-100"
            onChange={(event) => {
              const input = event.currentTarget;
              const file = input.files?.[0];
              input.value = "";
              if (file) {
                void readBackup(file).then(setRestore);
              }
            }}
          />
        </label>
        {restore.step === "failed" && (
          <Notice tone="warning">{restore.message}</Notice>
        )}
        {restore.step === "confirm" && (
          <Notice>
            <p>{summarize(restore.workspace)}</p>
            {restore.issueCount > 0 && (
              <p className="mt-1">
                It has {restore.issueCount}{" "}
                {restore.issueCount === 1 ? "field" : "fields"} to fix, marked
                in the editor.
              </p>
            )}
            <div className="mt-3">
              <ConfirmButton
                variant="primary"
                question="Restore this backup?"
                note={REPLACES}
                confirmLabel="Replace my data with it"
                onConfirm={() => {
                  store.replace(restore.workspace);
                  setRestore({ step: "done" });
                }}
              >
                Restore this backup
              </ConfirmButton>
            </div>
          </Notice>
        )}
        {restore.step === "done" && (
          <Notice>
            Restored. Carry on with your{" "}
            <Link className="underline" to="/profile">
              profile
            </Link>
            .
          </Notice>
        )}
      </Section>

      <Section title="Try a sample">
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
                note={REPLACES}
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

      <Section title="Delete everything">
        <p>
          Removes your profile, CVs, guidance and AI key from this browser, and
          starts again with the default guidelines. Download a backup first if
          you may want them back. The key isn't in it.
        </p>
        <ConfirmButton
          variant="danger"
          question="Delete all your data?"
          note="Your profile, CVs, guidance and AI key are deleted from this browser, and the app keeps no copy anywhere else. This can't be undone."
          confirmLabel="Yes, delete all my data"
          onConfirm={() => {
            store.reset();
            aiSettingsStore.forget();
            setRestore({ step: "idle" });
          }}
        >
          Delete all my data
        </ConfirmButton>
      </Section>
    </div>
  );
}
