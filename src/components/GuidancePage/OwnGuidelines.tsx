import { PenLine, Plus } from "lucide-react";
import { useState } from "react";
import { newId, type Guideline } from "../../core/index.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { Section } from "../sharedComponents/Section.tsx";
import { useWorkspaceStore } from "../../customHooks/useWorkspace.ts";
import { DeleteGuidance } from "./DeleteGuidance.tsx";
import { GuidelineForm } from "./GuidelineForm.tsx";
import { GuidelineItem } from "./GuidelineItem.tsx";

export function OwnGuidelines({ guidelines }: { guidelines: Guideline[] }) {
  const store = useWorkspaceStore();
  const [adding, setAdding] = useState(false);

  return (
    <Section
      title="Your own guidelines"
      icon={PenLine}
      action={
        <DeleteGuidance
          things="your own guidelines"
          group={{ withoutSource: guidelines }}
        />
      }
    >
      {guidelines.length === 0 ? (
        <p>
          Rules of your own for every CV, such as "Leave out hobbies unless they
          relate to the job". A CV's own instructions are for that CV only.
        </p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {guidelines.map((guideline) => (
            <GuidelineItem key={guideline.id} guideline={guideline} />
          ))}
        </ul>
      )}
      {adding ? (
        <GuidelineForm
          initial={{ text: "", category: "content" }}
          withCategory
          onSave={(content) => {
            store.update((workspace) => ({
              ...workspace,
              guidelines: [
                ...workspace.guidelines,
                { ...content, id: newId("gl"), origin: "user", enabled: true },
              ],
            }));
            setAdding(false);
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      ) : (
        <Button
          onClick={() => {
            setAdding(true);
          }}
        >
          <Plus />
          Write your own
        </Button>
      )}
    </Section>
  );
}
