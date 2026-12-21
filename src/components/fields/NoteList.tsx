import type { FieldNote } from "../../contextData/FieldNotesContext.ts";

const TONES = {
  check: "font-medium text-amber-800",
  info: "text-stone-500",
};

export function NoteList({
  id,
  notes,
}: {
  id: string;
  notes: readonly FieldNote[];
}) {
  if (notes.length === 0) return null;
  return (
    <ul id={id} className="flex flex-col gap-0.5 text-xs">
      {notes.map(({ tone, text }) => (
        <li key={text} className={TONES[tone]}>
          {text}
        </li>
      ))}
    </ul>
  );
}
