import type { Recommendation } from "@cv-guider/core";
import { useState } from "react";
import { FieldFrame, inputClass } from "../../fields/FieldFrame.tsx";
import { withOptional, type Update } from "../../fields/update.ts";
import { Button } from "../../ui/Button.tsx";
import { GuidelineList } from "./GuidelineList.tsx";

const LIST = new Intl.ListFormat("en");

function basisInShort({
  guidelineIds,
  preferences,
  general,
}: Recommendation["basis"]): string {
  const count = guidelineIds.length;
  return LIST.format([
    ...(count === 0
      ? []
      : [count === 1 ? "a guideline" : `${String(count)} guidelines`]),
    ...(preferences ? ["what this CV is for"] : []),
    ...(general ? ["general CV advice"] : []),
  ]);
}

function Basis({ basis }: { basis: Recommendation["basis"] }) {
  const { guidelineIds } = basis;
  const inShort = `Based on ${basisInShort(basis)}`;
  if (guidelineIds.length === 0) {
    return <p className="text-sm text-stone-600">{inShort}</p>;
  }
  return (
    <details className="text-sm text-stone-600">
      <summary className="cursor-pointer">{inShort}</summary>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <GuidelineList ids={guidelineIds} />
      </ul>
    </details>
  );
}

interface EditFormProps {
  recommendation: Recommendation;
  onSave: (text: string) => void;
  onCancel: () => void;
}

function EditForm({
  recommendation: { text: suggested, userEdit },
  onSave,
  onCancel,
}: EditFormProps) {
  const [text, setText] = useState(userEdit ?? suggested);
  const [blank, setBlank] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const written = text.trim();
        if (written === "") setBlank(true);
        else onSave(written);
      }}
    >
      <FieldFrame
        label="Recommendation"
        messages={
          blank ? ["Write something, or cancel and reject it instead."] : []
        }
        required
      >
        {({ id, describedBy, invalid }) => (
          <textarea
            id={id}
            rows={2}
            autoFocus
            className={`${inputClass} field-sizing-content max-h-96 min-h-16`}
            value={text}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => {
              setText(event.currentTarget.value);
            }}
          />
        )}
      </FieldFrame>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary">
          Save and accept
        </Button>
        {text !== suggested && (
          <Button
            onClick={() => {
              setText(suggested);
            }}
          >
            Use the AI's wording
          </Button>
        )}
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

const DECISIONS = [
  { value: "accepted", label: "Accept" },
  { value: "rejected", label: "Reject" },
] as const;

interface RecommendationItemProps {
  recommendation: Recommendation;
  update: Update<Recommendation>;
}

export function RecommendationItem({
  recommendation,
  update,
}: RecommendationItemProps) {
  const { text, userEdit, basis, decision } = recommendation;
  const [editing, setEditing] = useState(false);
  const shown = userEdit ?? text;

  if (editing) {
    return (
      <li className="py-3">
        <EditForm
          recommendation={recommendation}
          onSave={(written) => {
            update((current) => ({
              ...withOptional(
                current,
                "userEdit",
                written === current.text ? undefined : written,
              ),
              decision: "accepted",
            }));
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
    <li className="space-y-1.5 py-3">
      <p
        className={
          decision === "rejected"
            ? "text-stone-500 line-through"
            : "text-stone-900"
        }
      >
        {shown}
      </p>
      <Basis basis={basis} />
      <div className="flex flex-wrap gap-2 pt-1">
        {DECISIONS.map(({ value, label }) => {
          const chosen = decision === value;
          return (
            <Button
              key={value}
              variant={chosen ? "primary" : "secondary"}
              aria-label={`${label}: ${shown}`}
              aria-pressed={chosen}
              onClick={() => {
                update((current) => ({
                  ...current,
                  decision: chosen ? "pending" : value,
                }));
              }}
            >
              {chosen && <span aria-hidden="true">✓</span>}
              {label}
            </Button>
          );
        })}
        <Button
          variant="quiet"
          aria-label={`Edit: ${shown}`}
          onClick={() => {
            setEditing(true);
          }}
        >
          Edit
        </Button>
      </div>
    </li>
  );
}
