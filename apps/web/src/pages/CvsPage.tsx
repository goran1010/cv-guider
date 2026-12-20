import {
  duplicateDraft,
  profileChanges,
  profileItemNames,
} from "@cv-guider/core";
import {
  Copy,
  FileText,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Link } from "react-router";
import { counted, formatTimestamp } from "../format.ts";
import { byLastEdit } from "../next-step.ts";
import { Button, ButtonLink } from "../ui/Button.tsx";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { IconTile } from "../ui/IconTile.tsx";
import { PageHeading } from "../ui/PageHeading.tsx";
import { useWorkspace, useWorkspaceStore } from "../workspace/hooks.ts";
import { DeleteAll } from "./DeleteAll.tsx";
import { Examples } from "./examples/Examples.tsx";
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
        <ul className="mt-6 flex flex-col gap-3">
          {workspace.drafts.toSorted(byLastEdit).map((draft) => (
            <li
              key={draft.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-stone-200 bg-white px-4 py-3"
            >
              <IconTile icon={FileText} />
              <div className="min-w-0 flex-1 basis-48">
                <Link
                  to={`/cvs/${draft.id}`}
                  className="font-medium text-accent-800 hover:underline"
                >
                  {draft.name}
                </Link>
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
                  <Copy />
                  Duplicate
                </Button>
                <ConfirmButton
                  variant="danger"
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
