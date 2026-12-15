import { useState, type ReactNode } from "react";
import { Button } from "./Button.tsx";
import type { ButtonVariant } from "./styles.ts";

interface ConfirmButtonProps {
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  variant?: ButtonVariant;
}

// a two-step button for actions that can't be undone
export function ConfirmButton({
  children,
  confirmLabel,
  onConfirm,
  variant = "secondary",
}: ConfirmButtonProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button
        variant={variant}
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
