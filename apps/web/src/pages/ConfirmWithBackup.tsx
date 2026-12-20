import { downloadBackup } from "../backup.ts";
import {
  ConfirmButton,
  type ConfirmButtonProps,
} from "../ui/ConfirmButton.tsx";
import { useWorkspace } from "../workspace/hooks.ts";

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
