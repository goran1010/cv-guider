import { useState, type ReactNode } from "react";
import { Button } from "./Button.tsx";
import { Dialog } from "./Dialog.tsx";
import type { ButtonVariant } from "../../utils/buttonStyles.ts";

interface QuestionProps {
  // what the dialog asks; it covers the page, so it names the thing it's about
  question: string;
  // what else to know before going through with it
  note?: ReactNode;
  confirmLabel: string;
  // red unless nothing is lost by it
  confirmVariant?: ButtonVariant;
  // something to choose on the way, as a box that's ticked or not
  option?: { label: string; isOn?: boolean } | undefined;
  onConfirm: (option: boolean) => void;
}

export interface ConfirmButtonProps extends QuestionProps {
  children: ReactNode;
  variant?: ButtonVariant;
  disabled?: boolean;
  "aria-label"?: string | undefined;
}

// rendered only while it's asked, so the box starts as it should every time
function Question({
  question,
  note,
  confirmLabel,
  confirmVariant = "danger",
  option,
  onConfirm,
  onClose,
}: QuestionProps & { onClose: () => void }) {
  const [isOn, setIsOn] = useState(option?.isOn ?? false);
  return (
    <Dialog title={question} note={note} onClose={onClose}>
      {option && (
        <label className="mb-2 flex basis-full items-center gap-2">
          <input
            type="checkbox"
            className="size-4 shrink-0 accent-accent-700"
            checked={isOn}
            onChange={(event) => {
              setIsOn(event.currentTarget.checked);
            }}
          />
          {option.label}
        </label>
      )}
      <Button onClick={onClose}>Cancel</Button>
      <Button
        variant={confirmVariant}
        onClick={() => {
          onClose();
          onConfirm(isOn);
        }}
      >
        {confirmLabel}
      </Button>
    </Dialog>
  );
}

// a button that asks first, for actions that can't be undone
export function ConfirmButton({
  children,
  variant = "secondary",
  disabled = false,
  "aria-label": ariaLabel,
  ...question
}: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button
        variant={variant}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        onClick={() => {
          setAsking(true);
        }}
      >
        {children}
      </Button>
      {asking && (
        <Question
          {...question}
          onClose={() => {
            setAsking(false);
          }}
        />
      )}
    </>
  );
}
