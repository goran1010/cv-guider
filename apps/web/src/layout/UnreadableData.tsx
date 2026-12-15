import { useState } from "react";
import { downloadFile, localDate } from "../files.ts";
import { useWorkspaceStore } from "../workspace/hooks.ts";
import { Button } from "../ui/Button.tsx";
import { PageHeading } from "../ui/PageHeading.tsx";
import type { WorkspaceIssue } from "@cv-guider/core";

interface UnreadableDataProps {
  raw: string;
  issues: WorkspaceIssue[] | null;
}

export function UnreadableData({ raw, issues }: UnreadableDataProps) {
  const store = useWorkspaceStore();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="max-w-prose">
      <PageHeading title="Your saved data can't be read">
        The data saved in this browser isn't in a form this version of CVGuider
        understands, so nothing has been changed. If you used a newer version in
        another tab, reload this page.
      </PageHeading>
      {issues === null ? (
        <p className="text-sm text-stone-600">It isn't valid JSON.</p>
      ) : (
        <ul className="list-disc pl-5 text-sm text-stone-600">
          {issues.slice(0, 5).map((issue) => {
            const path = issue.path.map(String).join(".") || "(top level)";
            return (
              <li key={`${path} ${issue.message}`}>
                <code>{path}</code>: {issue.message}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          variant="primary"
          onClick={() => {
            downloadFile(
              `cv-guider-unreadable-${localDate(new Date())}.json`,
              raw,
              "application/json",
            );
          }}
        >
          Download it
        </Button>
        {confirming ? (
          <>
            <Button variant="danger" onClick={store.reset}>
              Delete it and start over
            </Button>
            <Button
              variant="quiet"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Keep it
            </Button>
          </>
        ) : (
          <Button
            onClick={() => {
              setConfirming(true);
            }}
          >
            Start over
          </Button>
        )}
      </div>
    </div>
  );
}
