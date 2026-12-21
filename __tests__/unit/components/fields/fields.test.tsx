import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import {
  emptyWorkspace,
  type ProfileBasics,
  type SkillGroup,
} from "../../../../src/core/index.ts";
import {
  renderWithStore,
  storeWith,
  workspaceOf,
} from "../../../utils/renderWithStore.tsx";
import {
  useUpdateProfile,
  useWorkspace,
} from "../../../../src/customHooks/useWorkspace.ts";
import { ItemList } from "../../../../src/components/fields/ItemList.tsx";
import { StringListField } from "../../../../src/components/fields/StringListField.tsx";
import { TagsField } from "../../../../src/components/fields/TagsField.tsx";
import { TextField } from "../../../../src/components/fields/TextField.tsx";
import {
  emptyAsAbsent,
  moveItem,
  withOptional,
  type Update,
} from "../../../../src/utils/update.ts";

function useBasics(): [ProfileBasics, Update<ProfileBasics>] {
  const { profile } = useWorkspace();
  const updateProfile = useUpdateProfile();
  return [
    profile.basics,
    (recipe) => {
      updateProfile((current) => ({
        ...current,
        basics: recipe(current.basics),
      }));
    },
  ];
}

function BasicsFields() {
  const [basics, update] = useBasics();
  return (
    <>
      <TextField
        label="Name"
        required
        path={["profile", "basics", "name"]}
        value={basics.name}
        onChange={(name) => {
          update((current) => ({ ...current, name }));
        }}
      />
      <TextField
        label="Email"
        type="email"
        path={["profile", "basics", "email"]}
        value={basics.email}
        onChange={(email) => {
          update((current) =>
            withOptional(current, "email", emptyAsAbsent(email)),
          );
        }}
      />
    </>
  );
}

function skillsWorkspace(items: string[]) {
  const workspace = emptyWorkspace();
  workspace.profile.skills = [{ id: "skill_aaaaaaaa", group: "Web", items }];
  return workspace;
}

function SkillTags() {
  const { profile } = useWorkspace();
  const updateProfile = useUpdateProfile();
  const group = profile.skills[0];
  if (!group) return null;
  return (
    <TagsField
      label="Skills"
      path={["profile", "skills", 0, "items"]}
      items={group.items}
      update={(recipe) => {
        updateProfile((current) => ({
          ...current,
          skills: current.skills.map((entry) => ({
            ...entry,
            items: recipe(entry.items),
          })),
        }));
      }}
    />
  );
}

function SkillLines() {
  const { profile } = useWorkspace();
  const updateProfile = useUpdateProfile();
  const group = profile.skills[0];
  if (!group) return null;
  return (
    <StringListField
      label="Highlights"
      itemLabel="Highlight"
      addLabel="Add a highlight"
      path={["profile", "skills", 0, "items"]}
      items={group.items}
      update={(recipe) => {
        updateProfile((current) => ({
          ...current,
          skills: current.skills.map((entry) => ({
            ...entry,
            items: recipe(entry.items),
          })),
        }));
      }}
    />
  );
}

function SkillGroups({ remove }: { remove: (id: string) => void }) {
  const { profile } = useWorkspace();
  const updateProfile = useUpdateProfile();
  return (
    <ItemList<SkillGroup>
      items={profile.skills}
      update={(recipe) => {
        updateProfile((current) => ({
          ...current,
          skills: recipe(current.skills),
        }));
      }}
      remove={remove}
      usedIn={(id) => (id === "skill_bbbbbbbb" ? 2 : 0)}
      path={["profile", "skills"]}
      newItem={() => ({ id: "skill_cccccccc", group: "", items: [] })}
      addLabel="Add a group"
      emptyText="No groups yet."
      title={(group) => group.group || "New group"}
    >
      {(group, update, path) => (
        <TextField
          label="Group"
          required
          path={[...path, "group"]}
          value={group.group}
          onChange={(name) => {
            update((current) => ({ ...current, group: name }));
          }}
        />
      )}
    </ItemList>
  );
}

describe("update helpers", () => {
  test("withOptional sets an optional value or drops its key", () => {
    const value: { a: number; b?: number } = { a: 1, b: 2 };

    expect(withOptional(value, "b", 3)).toEqual({ a: 1, b: 3 });
    expect(withOptional(value, "b", undefined)).toEqual({ a: 1 });
    // @ts-expect-error a required key can't be dropped
    withOptional(value, "a", undefined);
  });

  test("emptyAsAbsent only treats empty text as absent", () => {
    expect(emptyAsAbsent("")).toBeUndefined();
    expect(emptyAsAbsent(" ")).toBe(" ");
  });

  test("moveItem moves within bounds and ignores moves past the ends", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
  });
});

describe("TextField", () => {
  test("keeps a blank required field quiet until the user leaves it", async () => {
    renderWithStore(<BasicsFields />);
    const name = screen.getByLabelText("Name");

    expect(name).not.toHaveAttribute("aria-invalid", "true");
    await userEvent.click(name);
    await userEvent.tab();

    expect(name).toHaveAccessibleDescription("Required");
    expect(name).toHaveAttribute("aria-invalid", "true");
  });

  test("saves as you type and clears the issue", async () => {
    const { store } = renderWithStore(<BasicsFields />);
    const name = screen.getByLabelText("Name");

    await userEvent.type(name, "Jordan Ellis");
    await userEvent.tab();

    expect(workspaceOf(store).profile.basics.name).toBe("Jordan Ellis");
    expect(name).not.toHaveAttribute("aria-invalid", "true");
  });

  test("shows a format issue as soon as there's text", async () => {
    renderWithStore(<BasicsFields />);
    const email = screen.getByLabelText("Email (optional)");

    await userEvent.type(email, "jordan@");

    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email.getAttribute("aria-describedby")).not.toBeNull();
  });

  test("drops an optional field's key when it's emptied", async () => {
    const { store } = renderWithStore(<BasicsFields />);
    const email = screen.getByLabelText("Email (optional)");

    await userEvent.type(email, "a");
    expect(workspaceOf(store).profile.basics).toHaveProperty("email", "a");
    await userEvent.clear(email);

    expect(workspaceOf(store).profile.basics).not.toHaveProperty("email");
  });
});

describe("StringListField", () => {
  test("adds, edits, moves and removes entries", async () => {
    const { store } = renderWithStore(
      <SkillLines />,
      storeWith(skillsWorkspace(["first"])),
    );
    const items = () => workspaceOf(store).profile.skills[0]?.items;

    await userEvent.click(
      screen.getByRole("button", { name: "Add a highlight" }),
    );
    expect(screen.getByLabelText("Highlight 2")).toHaveFocus();
    await userEvent.keyboard("second");
    expect(items()).toEqual(["first", "second"]);

    await userEvent.click(
      screen.getByRole("button", { name: "Move Highlight 2 up" }),
    );
    expect(items()).toEqual(["second", "first"]);

    await userEvent.click(
      screen.getByRole("button", { name: "Remove Highlight 1" }),
    );
    expect(items()).toEqual(["first"]);
  });

  test("flags an empty entry once the user has left it", async () => {
    renderWithStore(<SkillLines />, storeWith(skillsWorkspace([])));

    await userEvent.click(
      screen.getByRole("button", { name: "Add a highlight" }),
    );
    expect(screen.queryByText(/^Empty/)).not.toBeInTheDocument();
    await userEvent.tab();

    expect(
      screen.getByText("Empty: write something or remove it."),
    ).toBeInTheDocument();
  });
});

describe("TagsField", () => {
  test("adds on Enter and on commas, skipping duplicates", async () => {
    const { store } = renderWithStore(
      <SkillTags />,
      storeWith(skillsWorkspace(["React"])),
    );
    const input = screen.getByLabelText("Skills (optional)");

    await userEvent.type(input, "TypeScript{Enter}");
    await userEvent.type(input, "react, Node.js, CSS");
    await userEvent.tab();

    expect(workspaceOf(store).profile.skills[0]?.items).toEqual([
      "React",
      "TypeScript",
      "Node.js",
      "CSS",
    ]);
    expect(input).toHaveValue("");
  });

  test("removes a tag", async () => {
    const { store } = renderWithStore(
      <SkillTags />,
      storeWith(skillsWorkspace(["React", "CSS"])),
    );

    await userEvent.click(screen.getByRole("button", { name: "Remove React" }));

    expect(workspaceOf(store).profile.skills[0]?.items).toEqual(["CSS"]);
  });

  test("changes nothing when left empty", async () => {
    const store = storeWith(skillsWorkspace(["React"]));
    const before = workspaceOf(store);
    renderWithStore(<SkillTags />, store);

    await userEvent.click(screen.getByLabelText("Skills (optional)"));
    await userEvent.tab();

    expect(workspaceOf(store)).toBe(before);
  });
});

describe("ItemList", () => {
  function groups(...names: string[]) {
    const workspace = emptyWorkspace();
    const ids = ["skill_aaaaaaaa", "skill_bbbbbbbb"];
    workspace.profile.skills = names.map((group, index) => ({
      id: ids[index] ?? "",
      group,
      items: [],
    }));
    return workspace;
  }

  test("adds an item and opens it", async () => {
    const { store } = renderWithStore(
      <SkillGroups remove={vi.fn()} />,
      storeWith(groups()),
    );

    expect(screen.getByText("No groups yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a group" }));

    expect(workspaceOf(store).profile.skills).toEqual([
      { id: "skill_cccccccc", group: "", items: [] },
    ]);
    expect(screen.getByLabelText("Group")).toBeVisible();
  });

  test("moves items", async () => {
    const { store } = renderWithStore(
      <SkillGroups remove={vi.fn()} />,
      storeWith(groups("Web", "Data")),
    );

    await userEvent.click(screen.getByText("Data"));
    const data = screen.getByText("Data").closest("details");
    if (!data) throw new Error("no details");
    await userEvent.click(
      within(data).getByRole("button", { name: "Move up" }),
    );

    expect(
      workspaceOf(store).profile.skills.map((group) => group.group),
    ).toEqual(["Data", "Web"]);
  });

  test("removes an item after confirmation, saying which CVs use it", async () => {
    const remove = vi.fn();
    renderWithStore(
      <SkillGroups remove={remove} />,
      storeWith(groups("Web", "Data")),
    );

    await userEvent.click(screen.getByText("Data"));
    const data = screen.getByText("Data").closest("details");
    if (!data) throw new Error("no details");
    await userEvent.click(within(data).getByRole("button", { name: "Remove" }));
    const dialog = screen.getByRole("dialog", { name: 'Remove "Data"?' });
    expect(dialog).toHaveAccessibleDescription(
      "It also goes from 2 CVs that use it. This can't be undone.",
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Yes, remove it" }),
    );

    expect(remove).toHaveBeenCalledWith("skill_bbbbbbbb");
  });

  test("shows how many issues an item has", () => {
    renderWithStore(
      <SkillGroups remove={vi.fn()} />,
      storeWith(groups("Web", " ")),
    );

    expect(screen.getByText("1 to fix")).toBeInTheDocument();
  });
});
