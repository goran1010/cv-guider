import { duplicateDraft, newDraft, type CvDraft } from "@cv-guider/core";
import { Link, useNavigate } from "react-router";
import { formatTimestamp } from "../format.ts";
import { Button } from "../ui/Button.tsx";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { Notice } from "../ui/Notice.tsx";
import { PageHeading } from "../ui/PageHeading.tsx";
import { useWorkspace, useWorkspaceStore } from "../workspace/hooks.ts";

function byLastEdit(a: CvDraft, b: CvDraft): number {
  return b.updatedAt.localeCompare(a.updatedAt);
}

export function CvsPage() {
  const workspace = useWorkspace();
  const store = useWorkspaceStore();
  const navigate = useNavigate();
  const { profile } = workspace;
  const profileStarted =
    profile.basics.name.trim() !== "" ||
    [profile.work, profile.projects, profile.education].some(
      (items) => items.length > 0,
    );

  function create() {
    const draft = newDraft(profile, { name: "Untitled CV" });
    store.update((current) => ({
      ...current,
      drafts: [...current.drafts, draft],
    }));
    void navigate(`/cvs/${draft.id}`);
  }

  return (
    <>
      <PageHeading title="CVs">
        One CV for each kind of role, made from your profile. A new CV starts
        with everything in it; take out what doesn't fit and reword the rest.
      </PageHeading>
      {!profileStarted && (
        <div className="mb-6">
          <Notice>
            Your profile is empty, so a new CV would be too.{" "}
            <Link className="underline" to="/profile">
              Fill in your profile
            </Link>{" "}
            first, or load a sample from{" "}
            <Link className="underline" to="/data">
              Your data
            </Link>
            .
          </Notice>
        </div>
      )}
      <Button variant="primary" onClick={create}>
        New CV
      </Button>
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
