import {
  WORKSPACE_SCHEMA_VERSION,
  readWorkspace,
  type Workspace,
} from "@cv-guider/core";
import { Download, Upload } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { downloadFile, localDate } from "../../files.ts";
import { formatTimestamp } from "../../format.ts";
import { Button } from "../../ui/Button.tsx";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";
import { Notice } from "../../ui/Notice.tsx";
import { Section } from "../../ui/Section.tsx";
import { useWorkspace, useWorkspaceStore } from "../../workspace/hooks.ts";
import { REPLACES_ALL } from "./replaces-all.ts";

type Restore =
  | { step: "idle" }
  | { step: "failed"; message: string }
  | { step: "confirm"; workspace: Workspace; issueCount: number }
  | { step: "done" };

function summarize(workspace: Workspace): string {
  const name = workspace.profile.basics.name.trim() || "No name yet";
  const cvs = workspace.drafts.length;
  return `${name}, ${String(cvs)} ${cvs === 1 ? "CV" : "CVs"}, saved ${formatTimestamp(workspace.updatedAt)}.`;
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

export function Backup() {
  const store = useWorkspaceStore();
  const workspace = useWorkspace();
  const [restore, setRestore] = useState<Restore>({ step: "idle" });
  return (
    <>
      <Section id="backup" title="Back up" icon={Download}>
        <p>
          A backup is one file with your info, CVs and advice, but not your AI
          key. Keep it somewhere safe, or restore it in another browser.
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

      <Section title="Restore a backup" icon={Upload}>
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
                note={REPLACES_ALL}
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
            Restored. Carry on with{" "}
            <Link className="underline" to="/profile">
              your info
            </Link>
            .
          </Notice>
        )}
      </Section>
    </>
  );
}
