import { newId, type ProjectItem } from "../../core/index.ts";
import { ItemList } from "../../fields/ItemList.tsx";
import { SelectField } from "../../fields/SelectField.tsx";
import { StringListField } from "../../fields/StringListField.tsx";
import { TagsField } from "../../fields/TagsField.tsx";
import { TextAreaField } from "../../fields/TextAreaField.tsx";
import { DateField, TextField } from "../../fields/TextField.tsx";
import { emptyAsAbsent, withOptional } from "../../fields/update.ts";
import { FormGrid } from "./FormGrid.tsx";
import { period, useProfileList } from "./use-profile-list.ts";

const KINDS = [
  { value: "personal", label: "Personal" },
  { value: "open-source", label: "Open source" },
  { value: "professional", label: "Professional" },
] as const satisfies readonly { value: ProjectItem["kind"]; label: string }[];

function newProject(): ProjectItem {
  return {
    id: newId("proj"),
    name: "",
    kind: "personal",
    description: "",
    technologies: [],
    highlights: [],
  };
}

type OptionalText = "role" | "url" | "repoUrl" | "startDate" | "endDate";

export function ProjectsEditor() {
  const list = useProfileList("projects");

  return (
    <ItemList
      {...list}
      newItem={newProject}
      addLabel="Add a project"
      emptyText="No projects yet. Personal, open-source and work projects all count."
      title={(project) => project.name || "New project"}
      subtitle={(project) => period(project.startDate, project.endDate)}
    >
      {(project, update, path) => {
        const setOptional = (key: OptionalText) => (value: string) => {
          update((current) => withOptional(current, key, emptyAsAbsent(value)));
        };
        return (
          <>
            <FormGrid>
              <TextField
                label="Name"
                required
                path={[...path, "name"]}
                value={project.name}
                onChange={(name) => {
                  update((current) => ({ ...current, name }));
                }}
              />
              <SelectField
                label="Kind"
                path={[...path, "kind"]}
                value={project.kind}
                options={KINDS}
                onChange={(kind) => {
                  update((current) => ({ ...current, kind }));
                }}
              />
              <TextField
                label="Your role"
                hint="If others worked on it too."
                path={[...path, "role"]}
                value={project.role}
                onChange={setOptional("role")}
              />
              <div className="hidden sm:block" />
              <TextField
                label="Website"
                type="url"
                placeholder="https://"
                path={[...path, "url"]}
                value={project.url}
                onChange={setOptional("url")}
              />
              <TextField
                label="Repository"
                type="url"
                placeholder="https://"
                path={[...path, "repoUrl"]}
                value={project.repoUrl}
                onChange={setOptional("repoUrl")}
              />
              <DateField
                label="Start"
                path={[...path, "startDate"]}
                value={project.startDate}
                onChange={setOptional("startDate")}
              />
              <DateField
                label="End"
                hint="Leave empty if it's ongoing."
                path={[...path, "endDate"]}
                value={project.endDate}
                onChange={setOptional("endDate")}
              />
            </FormGrid>
            <TextAreaField
              label="About the project"
              hint="What it is and who it's for. Background for writing your CV, not printed as it is."
              path={[...path, "description"]}
              value={project.description}
              onChange={(description) => {
                update((current) => ({ ...current, description }));
              }}
            />
            <TagsField
              label="Technologies"
              placeholder="React"
              path={[...path, "technologies"]}
              items={project.technologies}
              update={(recipe) => {
                update((current) => ({
                  ...current,
                  technologies: recipe(current.technologies),
                }));
              }}
            />
            <StringListField
              label="Highlights"
              itemLabel="Highlight"
              addLabel="Add a highlight"
              hint="What you built and what came of it, one per entry."
              path={[...path, "highlights"]}
              items={project.highlights}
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
