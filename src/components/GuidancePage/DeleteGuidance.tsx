import {
  recommendationsLost,
  removeGuidance,
  type GroupedGuidance,
} from "../../core/index.ts";
import { counted } from "../../utils/format.ts";
import {
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { DeleteAll } from "../sharedComponents/DeleteAll.tsx";
import { lossNote } from "./utils/lossNote.ts";

interface DeleteGuidanceProps {
  things: string;
  isShort?: boolean;
  group: Partial<GroupedGuidance>;
  // what else to know before it's gone
  note?: string;
  offersBackup?: boolean;
}

export function DeleteGuidance({
  things,
  isShort = true,
  group: { sources = [], withoutSource = [] },
  note,
  offersBackup = true,
}: DeleteGuidanceProps) {
  const store = useWorkspaceStore();
  const workspace = useWorkspace();
  const without = (current: typeof workspace) =>
    removeGuidance(current, { sources, withoutSource });

  const after = without(workspace);
  const counts = [
    {
      one: "source",
      count: workspace.resources.length - after.resources.length,
    },
    {
      one: "guideline",
      count: workspace.guidelines.length - after.guidelines.length,
    },
  ].filter(({ count }) => count > 0);
  const notes = [
    `That's ${counts.map(({ count, one }) => counted(count, one)).join(" and ")}.`,
    note,
    lossNote(recommendationsLost(workspace, after)),
  ];
  return (
    <DeleteAll
      things={things}
      isShort={isShort}
      isEmpty={counts.length === 0}
      note={notes.filter((part) => part !== undefined).join(" ")}
      offersBackup={offersBackup}
      onDelete={() => {
        store.update(without);
      }}
    />
  );
}
