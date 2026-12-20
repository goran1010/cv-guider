import { useId } from "react";
import { newId, type LanguageItem } from "../../core/index.ts";
import { ItemList } from "../../fields/ItemList.tsx";
import { TextField } from "../../fields/TextField.tsx";
import { FormGrid } from "./FormGrid.tsx";
import { useProfileList } from "./use-profile-list.ts";

const LEVELS = [
  "Native",
  "Fluent",
  "Professional",
  "Conversational",
  "Basic",
  "C2",
  "C1",
  "B2",
  "B1",
  "A2",
  "A1",
];

export function LanguagesEditor() {
  const list = useProfileList("languages");
  const levelsId = useId();

  return (
    <>
      <datalist id={levelsId}>
        {LEVELS.map((level) => (
          <option key={level} value={level} />
        ))}
      </datalist>
      <ItemList
        {...list}
        newItem={(): LanguageItem => ({
          id: newId("lang"),
          language: "",
          level: "",
        })}
        addLabel="Add a language"
        emptyText="No languages yet. Include your native language."
        title={(entry) => entry.language || "New language"}
        subtitle={(entry) => entry.level || undefined}
      >
        {(entry, update, path) => (
          <FormGrid>
            <TextField
              label="Language"
              required
              path={[...path, "language"]}
              value={entry.language}
              onChange={(language) => {
                update((current) => ({ ...current, language }));
              }}
            />
            <TextField
              label="Level"
              required
              hint="In your words, or a CEFR level such as B2."
              list={levelsId}
              path={[...path, "level"]}
              value={entry.level}
              onChange={(level) => {
                update((current) => ({ ...current, level }));
              }}
            />
          </FormGrid>
        )}
      </ItemList>
    </>
  );
}
