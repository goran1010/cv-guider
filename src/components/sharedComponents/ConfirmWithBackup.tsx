import { downloadBackup } from "../../utils/backup.ts";
import { ConfirmButton, type ConfirmButtonProps } from "./ConfirmButton.tsx";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";

interface ConfirmWithBackupProps extends Omit<
  ConfirmButtonProps,
  "option" | "onConfirm"
> {
  onConfirm: () => void;
}

// for what takes away a lot of the person's own work at once
export function ConfirmWithBackup({
  onConfirm,
  ...props
}: ConfirmWithBackupProps) {
  const workspace = useWorkspace();
  return (
    <ConfirmButton
      {...props}
      option={{ label: "Download a backup first", isOn: true }}
      onConfirm={(withBackup) => {
        if (withBackup) downloadBackup(workspace);
        onConfirm();
      }}
    />
  );
}
