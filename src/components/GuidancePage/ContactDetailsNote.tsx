import { findContactDetails } from "../../core/index.ts";
import { Button } from "../sharedComponents/Button.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";

const SHOWN = 3;

interface ContactDetailsNoteProps {
  text: string;
  onTakeOut: () => void;
}

export function ContactDetailsNote({
  text,
  onTakeOut,
}: ContactDetailsNoteProps) {
  const { emails, phoneNumbers } = findContactDetails(text);
  const found = [...emails, ...phoneNumbers];
  if (found.length === 0) return null;
  const more = found.length - SHOWN;
  return (
    <div className="space-y-2">
      <Notice tone="warning">
        <span className="break-words">
          There are contact details in the text:{" "}
          {found.slice(0, SHOWN).join(", ")}
          {more > 0 && ` and ${String(more)} more`}. The AI doesn't need them.
        </span>
      </Notice>
      <Button onClick={onTakeOut}>Take them out</Button>
    </div>
  );
}
