import { newId, type AwardItem } from "../../core/index.ts";
import { ItemList } from "../../fields/ItemList.tsx";
import { TextAreaField } from "../../fields/TextAreaField.tsx";
import { DateField, TextField } from "../../fields/TextField.tsx";
import { emptyAsAbsent, withOptional } from "../../fields/update.ts";
import { FormGrid } from "./FormGrid.tsx";
import { useProfileList } from "./use-profile-list.ts";

type OptionalText = "awarder" | "date" | "description";

export function AwardsEditor() {
  const list = useProfileList("awards");

  return (
    <ItemList
      {...list}
      newItem={(): AwardItem => ({ id: newId("award"), title: "" })}
      addLabel="Add an award"
      emptyText="No awards yet. Prizes, scholarships and hackathon wins count."
      title={(award) => award.title || "New award"}
      subtitle={(award) => award.date}
    >
      {(award, update, path) => {
        const setOptional = (key: OptionalText) => (value: string) => {
          update((current) => withOptional(current, key, emptyAsAbsent(value)));
        };
        return (
          <>
            <FormGrid>
              <TextField
                label="Title"
                required
                path={[...path, "title"]}
                value={award.title}
                onChange={(title) => {
                  update((current) => ({ ...current, title }));
                }}
              />
              <TextField
                label="Awarded by"
                path={[...path, "awarder"]}
                value={award.awarder}
                onChange={setOptional("awarder")}
              />
              <DateField
                label="Date"
                path={[...path, "date"]}
                value={award.date}
                onChange={setOptional("date")}
              />
            </FormGrid>
            <TextAreaField
              label="What it was for"
              path={[...path, "description"]}
              value={award.description}
              onChange={setOptional("description")}
            />
          </>
        );
      }}
    </ItemList>
  );
}
