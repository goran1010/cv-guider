import { newId, type WorkItem } from "../../core/index.ts";
import { ItemList } from "../../fields/ItemList.tsx";
import { StringListField } from "../../fields/StringListField.tsx";
import { TextAreaField } from "../../fields/TextAreaField.tsx";
import { DateField, TextField } from "../../fields/TextField.tsx";
import { emptyAsAbsent, withOptional } from "../../fields/update.ts";
import { FormGrid } from "./FormGrid.tsx";
import { period, useProfileList } from "./use-profile-list.ts";

function newJob(): WorkItem {
  return {
    id: newId("work"),
    organization: "",
    role: "",
    startDate: "",
    description: "",
    highlights: [],
  };
}

export function WorkEditor() {
  const list = useProfileList("work");

  return (
    <ItemList
      {...list}
      newItem={newJob}
      addLabel="Add a job"
      emptyText="No jobs yet. Add paid work here; volunteering has its own section."
      title={(job) =>
        [job.role, job.organization].filter(Boolean).join(", ") || "New job"
      }
      subtitle={(job) => period(job.startDate, job.endDate)}
    >
      {(job, update, path) => (
        <>
          <FormGrid>
            <TextField
              label="Role"
              required
              path={[...path, "role"]}
              value={job.role}
              onChange={(role) => {
                update((current) => ({ ...current, role }));
              }}
            />
            <TextField
              label="Organization"
              required
              path={[...path, "organization"]}
              value={job.organization}
              onChange={(organization) => {
                update((current) => ({ ...current, organization }));
              }}
            />
            <DateField
              label="Start"
              required
              path={[...path, "startDate"]}
              value={job.startDate}
              onChange={(startDate) => {
                update((current) => ({ ...current, startDate }));
              }}
            />
            <DateField
              label="End"
              hint="Leave empty if you still work here."
              path={[...path, "endDate"]}
              value={job.endDate}
              onChange={(endDate) => {
                update((current) =>
                  withOptional(current, "endDate", emptyAsAbsent(endDate)),
                );
              }}
            />
            <TextField
              label="Location"
              path={[...path, "location"]}
              value={job.location}
              onChange={(location) => {
                update((current) =>
                  withOptional(current, "location", emptyAsAbsent(location)),
                );
              }}
            />
          </FormGrid>
          <TextAreaField
            label="About the role"
            hint="What the organization does and what the job covered. Background for writing your CV, not printed as it is."
            path={[...path, "description"]}
            value={job.description}
            onChange={(description) => {
              update((current) => ({ ...current, description }));
            }}
          />
          <StringListField
            label="Highlights"
            itemLabel="Highlight"
            addLabel="Add a highlight"
            hint="What you did and achieved, one per entry. Each CV picks from these and can reword them."
            path={[...path, "highlights"]}
            items={job.highlights}
            update={(recipe) => {
              update((current) => ({
                ...current,
                highlights: recipe(current.highlights),
              }));
            }}
          />
        </>
      )}
    </ItemList>
  );
}
