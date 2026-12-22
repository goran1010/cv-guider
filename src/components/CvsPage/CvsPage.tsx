import { Copy, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { Link } from "react-router";
import {
  duplicateDraft,
  mergeCv,
  profileChanges,
  profileItemNames,
} from "../../core/index.ts";
import { counted, formatTimestamp } from "../../utils/format.ts";
import { byLastEdit } from "../../utils/nextStep.ts";
import { Button, ButtonLink } from "../sharedComponents/Button.tsx";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";
import {
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { CvPicture } from "./CvPicture.tsx";
import { DeleteAll } from "../sharedComponents/DeleteAll.tsx";
import { Examples } from "../examples/Examples.tsx";
import { NothingForACv } from "./NothingForACv.tsx";

export function CvsPage() {
  const workspace = useWorkspace();
  const store = useWorkspaceStore();

  return (
    <>
      <PageHeading title="CVs" action={<DeleteCvs />}>
        One CV for each kind of role, or for each job, made from your info.
      </PageHeading>
      {profileItemNames(workspace.profile).size === 0 && (
        <div className="mb-6">
          <NothingForACv />
        </div>
      )}
      <ButtonLink to="/cvs/new" variant="primary">
        <Plus />
        New CV
      </ButtonLink>
      {workspace.drafts.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-stone-300 px-4 py-6 text-center text-stone-600">
          No CVs yet.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {workspace.drafts.toSorted(byLastEdit).map((draft) => (
            <li
              key={draft.id}
              className="flex flex-col gap-1 rounded-lg border border-stone-200 bg-white p-3 sm:p-4"
            >
              <Link
                to={`/cvs/${draft.id}`}
                className="group flex flex-col gap-3 font-medium break-words text-accent-800"
              >
                <CvPicture
                  id={draft.id}
                  cv={mergeCv(draft, workspace.profile)}
                />
                <span className="group-hover:underline">{draft.name}</span>
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-sm text-stone-500">
                  Edited {formatTimestamp(draft.updatedAt)}
                </p>
                <Waiting
                  count={profileChanges(draft, workspace.profile).length}
                />
                {draft.suggestion !== undefined && (
                  <p className="flex items-center gap-1.5 text-sm text-indigo-800">
                    <Sparkles className="size-4 shrink-0" />A version from the
                    AI to decide on
                  </p>
                )}
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <Button
                    aria-label={`Duplicate ${draft.name}`}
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
                    <Copy />
                    Duplicate
                  </Button>
                  <ConfirmButton
                    variant="danger"
                    aria-label={`Delete ${draft.name}`}
                    question={`Delete "${draft.name}"?`}
                    note="This can't be undone. Your info stays as it is."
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
                    <Trash2 />
                    Delete
                  </ConfirmButton>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-12">
        <Examples />
      </div>
    </>
  );
}

function DeleteCvs() {
  const { drafts } = useWorkspace();
  const store = useWorkspaceStore();
  return (
    <DeleteAll
      things="CVs"
      isEmpty={drafts.length === 0}
      note={`That's ${counted(drafts.length, "CV")}. Your info and advice stay as they are.`}
      onDelete={() => {
        store.update((current) => ({ ...current, drafts: [] }));
      }}
    />
  );
}

function Waiting({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <p className="flex items-center gap-1.5 text-sm text-sky-900">
      <RefreshCw className="size-4 shrink-0" />
      {counted(count, "change")} in your info to decide on
    </p>
  );
}
