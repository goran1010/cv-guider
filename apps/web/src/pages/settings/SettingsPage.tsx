import { useState } from "react";
import { PageHeading } from "../../ui/PageHeading.tsx";
import { AiKey } from "./AiKey.tsx";
import { Backup } from "./Backup.tsx";
import { DeleteEverything } from "./DeleteEverything.tsx";
import { Samples } from "./Samples.tsx";

export function SettingsPage() {
  const [deletions, setDeletions] = useState(0);
  return (
    <div className="space-y-6">
      <PageHeading title="Settings">
        Everything you enter is saved in this browser and nowhere else. Clearing
        the browser's site data deletes it, so keep a backup.
      </PageHeading>
      <AiKey />
      {/* a backup that was being restored has nothing to do with what's left */}
      <Backup key={deletions} />
      <Samples />
      <DeleteEverything
        onDeleted={() => {
          setDeletions((count) => count + 1);
        }}
      />
    </div>
  );
}
