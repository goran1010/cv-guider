import type { Workspace } from "@cv-guider/core";
import { downloadFile, localDate } from "./files.ts";

export function downloadBackup(workspace: Workspace) {
  downloadFile(
    `cv-guider-backup-${localDate(new Date())}.json`,
    JSON.stringify(workspace, null, 2),
    "application/json",
  );
}
