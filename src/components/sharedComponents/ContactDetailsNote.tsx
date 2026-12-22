import { findContactDetails } from "../../core/index.ts";
import { Button } from "./Button.tsx";
import { Notice } from "./Notice.tsx";

const SHOWN = 3;

interface ContactDetailsNoteProps {
  text: string;
  // where they are, for the sentence that points them out
  where?: string | undefined;
  onTakeOut: () => void;
}

export function ContactDetailsNote({
  text,
  where = "the text",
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
          There are contact details in {where}:{" "}
          {found.slice(0, SHOWN).join(", ")}
          {more > 0 && ` and ${String(more)} more`}. The AI doesn't need them.
        </span>
      </Notice>
      <Button onClick={onTakeOut}>Take them out</Button>
    </div>
  );
}
