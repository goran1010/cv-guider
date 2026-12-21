import { useId, useState } from "react";
import {
  changeGuideline,
  recommendationsLost,
  removeGuideline,
  type Guideline,
} from "../../core/index.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import {
  useUpdateGuideline,
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { CATEGORY_ICONS, CATEGORY_LABELS } from "./utils/categories.ts";
import { GuidelineForm } from "./GuidelineForm.tsx";
import { lossNote } from "./utils/lossNote.ts";

interface GuidelineItemProps {
  guideline: Guideline;
  // a note used word for word, which is changed and deleted as the note
  isNote?: boolean;
}

export function GuidelineItem({
  guideline,
  isNote = false,
}: GuidelineItemProps) {
  const { id, text, category, quote, caveat, enabled, origin } = guideline;
  const store = useWorkspaceStore();
  const workspace = useWorkspace();
  const update = useUpdateGuideline(id);
  const checkboxId = useId();
  const [editing, setEditing] = useState(false);
  const CategoryIcon = CATEGORY_ICONS[category];

  if (editing) {
    return (
      <li className="py-3">
        <GuidelineForm
          initial={{ text, category }}
          withCategory={origin === "user"}
          onSave={(saved) => {
            update((current) => changeGuideline(current, saved));
            setEditing(false);
          }}
          onCancel={() => {
            setEditing(false);
          }}
        />
      </li>
    );
  }
  return (
    <li className="flex gap-3 py-3">
      <input
        id={checkboxId}
        type="checkbox"
        className="mt-1 size-4 shrink-0 accent-accent-700"
        checked={enabled}
        onChange={(event) => {
          const { checked } = event.currentTarget;
          update((current) => changeGuideline(current, { enabled: checked }));
        }}
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <label
          htmlFor={checkboxId}
          className={`block cursor-pointer break-words whitespace-pre-line ${enabled ? "text-stone-900" : "text-stone-500"}`}
        >
          {text}
        </label>
        {quote !== undefined && (
          <blockquote className="border-l-2 border-stone-200 pl-3 text-sm text-stone-600">
            "{quote}"
          </blockquote>
        )}
        {caveat !== undefined && (
          <p className="text-sm text-amber-900">
            <span className="font-medium">Does it fit you?</span> {caveat}
          </p>
        )}
        {!isNote && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-0.5 font-medium text-stone-700">
              <CategoryIcon className="size-3.5 shrink-0" />
              {CATEGORY_LABELS[category]}
            </span>
            <span className="ml-auto flex flex-wrap justify-end">
              <Button
                variant="quiet"
                aria-label={`Edit: ${text}`}
                onClick={() => {
                  setEditing(true);
                }}
              >
                Edit
              </Button>
              <ConfirmButton
                variant="quiet"
                aria-label={`Delete: ${text}`}
                question="Delete this guideline?"
                note={
                  <>
                    <p>"{text}"</p>
                    <p>
                      {lossNote(
                        recommendationsLost(
                          workspace,
                          removeGuideline(workspace, id),
                        ),
                      )}
                    </p>
                  </>
                }
                confirmLabel="Yes, delete it"
                onConfirm={() => {
                  store.update((current) => removeGuideline(current, id));
                }}
              >
                Delete
              </ConfirmButton>
            </span>
          </div>
        )}
      </div>
    </li>
  );
}
