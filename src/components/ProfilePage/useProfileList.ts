import {
  draftsUsingItem,
  removeProfileItem,
  type Profile,
} from "../../core/index.ts";
import type { Update } from "../../utils/update.ts";
import {
  useUpdateProfile,
  useWorkspace,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";

type ListKey = {
  [K in keyof Profile]: Profile[K] extends { id: string }[] ? K : never;
}[keyof Profile];

export function useProfileList<Key extends ListKey>(key: Key) {
  const workspace = useWorkspace();
  const store = useWorkspaceStore();
  const updateProfile = useUpdateProfile();
  const update: Update<Profile[Key]> = (recipe) => {
    updateProfile((profile) => ({ ...profile, [key]: recipe(profile[key]) }));
  };
  return {
    items: workspace.profile[key],
    update,
    path: ["profile", key] as const,
    remove: (id: string) => {
      store.update((current) => removeProfileItem(current, id));
    },
    usedIn: (id: string) => draftsUsingItem(workspace, id).length,
  };
}

export function period(start: string | undefined, end: string | undefined) {
  if (start === undefined || start === "") return undefined;
  return `${start} - ${end ?? "now"}`;
}
