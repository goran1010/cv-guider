import { useState, type ReactNode } from "react";
import { Button } from "./Button.tsx";
import { Dialog } from "./Dialog.tsx";
import type { ButtonVariant } from "./styles.ts";

interface ConfirmButtonProps {
  children: ReactNode;
  // what the dialog asks; it covers the page, so it names the thing it's about
  question: string;
  // what else to know before going through with it
  note?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  // a second way to go through with it
  alternative?: { label: string; onConfirm: () => void } | undefined;
  variant?: ButtonVariant;
  disabled?: boolean;
  "aria-label"?: string;
}

// a button that asks first, for actions that can't be undone
export function ConfirmButton({
  children,
  question,
  note,
  confirmLabel,
  onConfirm,
  alternative,
  variant = "secondary",
  disabled = false,
  "aria-label": ariaLabel,
}: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);

  const close = () => {
    setAsking(false);
  };
  const choice = (label: string, act: () => void) => (
    <Button
      variant="danger"
      onClick={() => {
        close();
        act();
      }}
    >
      {label}
    </Button>
  );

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
        <Dialog title={question} note={note} onClose={close}>
          <Button onClick={close}>Cancel</Button>
          {alternative && choice(alternative.label, alternative.onConfirm)}
          {choice(confirmLabel, onConfirm)}
        </Dialog>
      )}
    </>
  );
}
