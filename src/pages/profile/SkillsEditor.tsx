import { newId, type SkillGroup } from "../../core/index.ts";
import { ItemList } from "../../fields/ItemList.tsx";
import { TagsField } from "../../fields/TagsField.tsx";
import { TextField } from "../../fields/TextField.tsx";
import { useProfileList } from "./use-profile-list.ts";

export function SkillsEditor() {
  const list = useProfileList("skills");

  return (
    <ItemList
      {...list}
      newItem={(): SkillGroup => ({ id: newId("skill"), group: "", items: [] })}
      addLabel="Add a skill group"
      emptyText="No skills yet. Group them, for example Languages, Frameworks, Tools."
      title={(group) => group.group || "New skill group"}
      subtitle={(group) =>
        group.items.length > 0 ? group.items.join(", ") : undefined
      }
    >
      {(group, update, path) => (
        <>
          <div className="max-w-sm">
            <TextField
              label="Group"
              required
              placeholder="Frameworks"
              path={[...path, "group"]}
              value={group.group}
              onChange={(name) => {
                update((current) => ({ ...current, group: name }));
              }}
            />
          </div>
          <TagsField
            label="Skills"
            placeholder="React"
            path={[...path, "items"]}
            items={group.items}
            update={(recipe) => {
              update((current) => ({
                ...current,
                items: recipe(current.items),
              }));
            }}
          />
        </>
      )}
    </ItemList>
  );
}
