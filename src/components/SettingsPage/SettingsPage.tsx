import { useState } from "react";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";
import { AiKey } from "./AiKey.tsx";
import { Backup } from "./Backup.tsx";
import { ResetEverything } from "./ResetEverything.tsx";

export function SettingsPage() {
  const [resets, setResets] = useState(0);
  return (
    <div className="space-y-6">
      <PageHeading title="Settings">
        Everything you enter is saved in this browser and nowhere else. Clearing
        the browser's site data deletes it, so keep a backup.
      </PageHeading>
      <AiKey />
      {/* a backup that was being restored has nothing to do with what's left */}
      <Backup key={resets} />
      <ResetEverything
        onReset={() => {
          setResets((count) => count + 1);
        }}
      />
    </div>
  );
}
