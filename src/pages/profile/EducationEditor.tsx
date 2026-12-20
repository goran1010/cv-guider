import { newId, type EducationItem } from "../../core/index.ts";
import { ItemList } from "../../fields/ItemList.tsx";
import { TextAreaField } from "../../fields/TextAreaField.tsx";
import { DateField, TextField } from "../../fields/TextField.tsx";
import { emptyAsAbsent, withOptional } from "../../fields/update.ts";
import { FormGrid } from "./FormGrid.tsx";
import { period, useProfileList } from "./use-profile-list.ts";

function newEducation(): EducationItem {
  return { id: newId("edu"), institution: "", qualification: "" };
}

type OptionalText = "startDate" | "endDate" | "notes";

export function EducationEditor() {
  const list = useProfileList("education");

  return (
    <ItemList
      {...list}
      newItem={newEducation}
      addLabel="Add education"
      emptyText="No education yet. Degrees, bootcamps and courses all count."
      title={(entry) =>
        [entry.qualification, entry.institution].filter(Boolean).join(", ") ||
        "New education"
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
                label="Qualification"
                required
                hint="Degree, diploma or course name."
                path={[...path, "qualification"]}
                value={entry.qualification}
                onChange={(qualification) => {
                  update((current) => ({ ...current, qualification }));
                }}
              />
              <TextField
                label="Institution"
                required
                path={[...path, "institution"]}
                value={entry.institution}
                onChange={(institution) => {
                  update((current) => ({ ...current, institution }));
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
                hint="Or the expected end."
                path={[...path, "endDate"]}
                value={entry.endDate}
                onChange={setOptional("endDate")}
              />
            </FormGrid>
            <TextAreaField
              label="Notes"
              hint="Grades, thesis, relevant modules."
              path={[...path, "notes"]}
              value={entry.notes}
              onChange={setOptional("notes")}
            />
          </>
        );
      }}
    </ItemList>
  );
}
