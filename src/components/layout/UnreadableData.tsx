import type { WorkspaceIssue } from "../../core/index.ts";
import { downloadFile, localDate } from "../../utils/files.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";
import { useWorkspaceStore } from "../../customHooks/useWorkspace.ts";

interface UnreadableDataProps {
  raw: string;
  issues: WorkspaceIssue[] | null;
}

export function UnreadableData({ raw, issues }: UnreadableDataProps) {
  const store = useWorkspaceStore();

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
        <ConfirmButton
          question="Delete the saved data?"
          note="This can't be undone, so download it first if you may want it back."
          confirmLabel="Delete it and start over"
          onConfirm={store.reset}
        >
          Start over
        </ConfirmButton>
      </div>
    </div>
  );
}
