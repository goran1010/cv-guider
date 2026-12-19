import { useState, type ReactNode } from "react";
import { Button } from "./Button.tsx";
import type { ButtonVariant } from "./styles.ts";

interface ConfirmButtonProps {
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  // a second way to go through with it
  alternative?: { label: string; onConfirm: () => void } | undefined;
  variant?: ButtonVariant;
  "aria-label"?: string;
}

// a two-step button for actions that can't be undone
export function ConfirmButton({
  children,
  confirmLabel,
  onConfirm,
  alternative,
  variant = "secondary",
  "aria-label": ariaLabel,
}: ConfirmButtonProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button
        variant={variant}
        aria-label={ariaLabel}
        onClick={() => {
          setConfirming(true);
        }}
      >
        {children}
      </Button>
    );
  }
  return (
    <span className="inline-flex flex-wrap gap-2">
      <Button
        variant="danger"
        autoFocus
        onClick={() => {
          setConfirming(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      {alternative && (
        <Button
          variant="danger"
          onClick={() => {
            setConfirming(false);
            alternative.onConfirm();
          }}
        >
          {alternative.label}
        </Button>
      )}
      <Button
        variant="quiet"
        onClick={() => {
          setConfirming(false);
        }}
      >
        Cancel
      </Button>
    </span>
  );
}
