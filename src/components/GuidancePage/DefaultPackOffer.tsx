import {
  declineDefaultPack,
  defaultPack,
  restoreDefaultPack,
} from "../../core/index.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { Section } from "../sharedComponents/Section.tsx";
import { useWorkspaceStore } from "../../customHooks/useWorkspace.ts";

export function DefaultPackOffer() {
  const store = useWorkspaceStore();
  return (
    <Section title="Add the default guidelines?">
      <p>
        CVGuider comes with {defaultPack().guidelines.length} guidelines on
        writing a CV, taken from The Odin Project's Getting Hired lessons and
        the articles they link. You can read, edit, turn off or delete each one.
        What you have stays as it is.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          onClick={() => {
            store.update((current) => restoreDefaultPack(current));
          }}
        >
          Add them
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            store.update(declineDefaultPack);
          }}
        >
          No thanks
        </Button>
      </div>
    </Section>
  );
}
