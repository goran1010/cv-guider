import { newId, type VolunteerItem } from "../../core/index.ts";
import { ItemList } from "../../fields/ItemList.tsx";
import { StringListField } from "../../fields/StringListField.tsx";
import { TextAreaField } from "../../fields/TextAreaField.tsx";
import { DateField, TextField } from "../../fields/TextField.tsx";
import { emptyAsAbsent, withOptional } from "../../fields/update.ts";
import { FormGrid } from "./FormGrid.tsx";
import { period, useProfileList } from "./use-profile-list.ts";

function newVolunteering(): VolunteerItem {
  return {
    id: newId("vol"),
    organization: "",
    role: "",
    description: "",
    highlights: [],
  };
}

type OptionalText = "startDate" | "endDate";

export function VolunteerEditor() {
  const list = useProfileList("volunteer");

  return (
    <ItemList
      {...list}
      newItem={newVolunteering}
      addLabel="Add volunteering"
      emptyText="No volunteering yet."
      title={(entry) =>
        [entry.role, entry.organization].filter(Boolean).join(", ") ||
        "New volunteering"
      }
      subtitle={(entry) => period(entry.startDate, entry.endDate)}
    >
      {(entry, update, path) => {
        const setOptional = (key: OptionalText) => (value: string) => {
          update((current) => withOptional(current, key, emptyAsAbsent(value)));
        };
        return (
          <>
            <FormGrid>
              <TextField
                label="Role"
                required
                path={[...path, "role"]}
                value={entry.role}
                onChange={(role) => {
                  update((current) => ({ ...current, role }));
                }}
              />
              <TextField
                label="Organization"
                required
                path={[...path, "organization"]}
                value={entry.organization}
                onChange={(organization) => {
                  update((current) => ({ ...current, organization }));
                }}
              />
              <DateField
                label="Start"
                path={[...path, "startDate"]}
                value={entry.startDate}
                onChange={setOptional("startDate")}
              />
              <DateField
                label="End"
                hint="Leave empty if it's ongoing."
                path={[...path, "endDate"]}
                value={entry.endDate}
                onChange={setOptional("endDate")}
              />
            </FormGrid>
            <TextAreaField
              label="About it"
              hint="Background for writing your CV, not printed as it is."
              path={[...path, "description"]}
              value={entry.description}
              onChange={(description) => {
                update((current) => ({ ...current, description }));
              }}
            />
            <StringListField
              label="Highlights"
              itemLabel="Highlight"
              addLabel="Add a highlight"
              path={[...path, "highlights"]}
              items={entry.highlights}
              update={(recipe) => {
                update((current) => ({
                  ...current,
                  highlights: recipe(current.highlights),
                }));
              }}
            />
          </>
        );
      }}
    </ItemList>
  );
}
