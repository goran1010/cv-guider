import {
  duplicateDraft,
  profileItemNames,
  type CvDraft,
} from "@cv-guider/core";
import { Link } from "react-router";
import { formatTimestamp } from "../format.ts";
import { Button, ButtonLink } from "../ui/Button.tsx";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { PageHeading } from "../ui/PageHeading.tsx";
import { useWorkspace, useWorkspaceStore } from "../workspace/hooks.ts";
import { NothingForACv } from "./NothingForACv.tsx";

function byLastEdit(a: CvDraft, b: CvDraft): number {
  return b.updatedAt.localeCompare(a.updatedAt);
}

export function CvsPage() {
  const workspace = useWorkspace();
  const store = useWorkspaceStore();

  return (
    <>
      <PageHeading title="CVs">
        One CV for each kind of role, or for each job, made from your profile.
      </PageHeading>
      {profileItemNames(workspace.profile).size === 0 && (
        <div className="mb-6">
          <NothingForACv />
        </div>
      )}
      <ButtonLink to="/cvs/new" variant="primary">
        New CV
      </ButtonLink>
      {workspace.drafts.length === 0 ? (
        <p className="mt-6 text-stone-600">No CVs yet.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {workspace.drafts.toSorted(byLastEdit).map((draft) => (
            <li
              key={draft.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-stone-200 bg-white px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <Link
                  to={`/cvs/${draft.id}`}
                  className="font-medium text-accent-800 hover:underline"
                >
                  {draft.name}
                </Link>
                <p className="text-sm text-stone-500">
                  Edited {formatTimestamp(draft.updatedAt)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="quiet"
                  onClick={() => {
                    store.update((current) => ({
                      ...current,
                      drafts: current.drafts.flatMap((entry) =>
                        entry.id === draft.id
                          ? [entry, duplicateDraft(entry)]
                          : [entry],
                      ),
                    }));
                  }}
                >
                  Duplicate
                </Button>
                <ConfirmButton
                  variant="danger"
                  question={`Delete "${draft.name}"?`}
                  note="This can't be undone. Your profile stays as it is."
                  confirmLabel="Yes, delete it"
                  onConfirm={() => {
                    store.update((current) => ({
                      ...current,
                      drafts: current.drafts.filter(
                        ({ id }) => id !== draft.id,
                      ),
                    }));
                  }}
                >
                  Delete
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
