import {
  removeGuideline,
  type Guideline,
  type GuidelineCategory,
} from "@cv-guider/core";
import { useId, useState } from "react";
import { Button } from "../../ui/Button.tsx";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";
import {
  useUpdateGuideline,
  useWorkspaceStore,
} from "../../workspace/hooks.ts";
import { GuidelineForm } from "./GuidelineForm.tsx";

const CATEGORY_LABELS: Record<GuidelineCategory, string> = {
  structure: "Structure",
  content: "Content",
  wording: "Wording",
  length: "Length",
  formatting: "Formatting",
  ats: "Applicant tracking systems",
  market: "Country or market",
  other: "Other",
};

export function GuidelineItem({ guideline }: { guideline: Guideline }) {
  const { id, text, category, quote, caveat, enabled } = guideline;
  const store = useWorkspaceStore();
  const update = useUpdateGuideline(id);
  const checkboxId = useId();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="py-3">
        <GuidelineForm
          initialText={text}
          onSave={(saved) => {
            update((current) => ({ ...current, text: saved }));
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
          update((current) => ({ ...current, enabled: checked }));
        }}
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <label
          htmlFor={checkboxId}
          className={`block ${enabled ? "text-stone-900" : "text-stone-500"}`}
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
            <span className="font-medium">
              Off at first: it may not fit you.
            </span>{" "}
            {caveat}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-stone-500">
          {CATEGORY_LABELS[category]}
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
              confirmLabel="Yes, delete it"
              onConfirm={() => {
                store.update((workspace) => removeGuideline(workspace, id));
              }}
            >
              Delete
            </ConfirmButton>
          </span>
        </div>
      </div>
    </li>
  );
}
