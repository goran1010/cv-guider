import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { ConfirmWithBackup } from "./ConfirmWithBackup.tsx";

interface DeleteAllProps {
  // what it deletes, after "Delete all": "CVs"
  things: string;
  // the button says only "Delete all" where the heading beside it names the things
  isShort?: boolean;
  // nothing to delete
  isEmpty: boolean;
  note: string;
  // off for what can be had back without one
  offersBackup?: boolean;
  onDelete: () => void;
}

export function DeleteAll({
  things,
  isShort = false,
  isEmpty,
  note,
  offersBackup = true,
  onDelete,
}: DeleteAllProps) {
  const doneRef = useRef<HTMLParagraphElement>(null);
  const [wasUsed, setWasUsed] = useState(false);
  const isDone = wasUsed && isEmpty;
  useEffect(() => {
    // the button that had the keyboard is gone
    if (isDone) doneRef.current?.focus();
  }, [isDone]);

  if (isEmpty) {
    return isDone ? (
      <p
        ref={doneRef}
        tabIndex={-1}
        className="py-1.5 text-sm text-stone-600 outline-none"
      >
        Deleted all {things}.
      </p>
    ) : null;
  }
  const label = `Delete all ${things}`;
  const Confirm = offersBackup ? ConfirmWithBackup : ConfirmButton;
  return (
    <Confirm
      variant="danger"
      aria-label={isShort ? label : undefined}
      question={`${label}?`}
      note={note}
      confirmLabel="Yes, delete all"
      onConfirm={() => {
        setWasUsed(true);
        onDelete();
      }}
    >
      <Trash2 />
      {isShort ? "Delete all" : label}
    </Confirm>
  );
}
