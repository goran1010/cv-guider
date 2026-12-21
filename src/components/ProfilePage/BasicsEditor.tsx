import { Plus, X } from "lucide-react";
import type { ProfileBasics } from "../../core/index.ts";
import { MoveButtons } from "../fields/MoveButtons.tsx";
import { TextField } from "../fields/TextField.tsx";
import {
  emptyAsAbsent,
  moveItem,
  withOptional,
  type Update,
} from "../../utils/update.ts";
import { Button } from "../sharedComponents/Button.tsx";
import {
  useUpdateProfile,
  useWorkspace,
} from "../../customHooks/useWorkspace.ts";
import { FormGrid } from "./FormGrid.tsx";
import { PhotoField } from "./PhotoField.tsx";

const PATH = ["profile", "basics"] as const;

function Links({
  links,
  update,
}: {
  links: ProfileBasics["links"];
  update: Update<ProfileBasics["links"]>;
}) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-medium text-stone-800">
        Links <span className="font-normal text-stone-500">(optional)</span>
      </h3>
      <p className="-mt-2 text-xs text-stone-500">
        Portfolio, GitHub, LinkedIn: whatever an employer should open.
      </p>
      {links.map((link, index) => {
        const name = `Link ${String(index + 1)}`;
        return (
          // links have no identity of their own; they're controlled inputs
          // eslint-disable-next-line react-x/no-array-index-key
          <fieldset key={index} className="flex flex-wrap items-end gap-2">
            <legend className="sr-only">{name}</legend>
            <div className="w-40">
              <TextField
                label="Label"
                required
                placeholder="GitHub"
                path={[...PATH, "links", index, "label"]}
                value={link.label}
                onChange={(label) => {
                  update((current) =>
                    current.map((entry, at) =>
                      at === index ? { ...entry, label } : entry,
                    ),
                  );
                }}
              />
            </div>
            <div className="min-w-60 flex-1">
              <TextField
                label="Address"
                type="url"
                required
                placeholder="https://"
                path={[...PATH, "links", index, "url"]}
                value={link.url}
                onChange={(url) => {
                  update((current) =>
                    current.map((entry, at) =>
                      at === index ? { ...entry, url } : entry,
                    ),
                  );
                }}
              />
            </div>
            <div className="flex pb-0.5">
              <MoveButtons
                name={name}
                index={index}
                count={links.length}
                onMove={(to) => {
                  update((current) => moveItem(current, index, to));
                }}
              />
              <Button
                variant="quiet"
                aria-label={`Remove ${name}`}
                onClick={() => {
                  update((current) => current.filter((_, at) => at !== index));
                }}
              >
                <X />
              </Button>
            </div>
          </fieldset>
        );
      })}
      <div>
        <Button
          onClick={() => {
            update((current) => [...current, { label: "", url: "" }]);
          }}
        >
          <Plus />
          Add a link
        </Button>
      </div>
    </div>
  );
}

export function BasicsEditor() {
  const { basics } = useWorkspace().profile;
  const updateProfile = useUpdateProfile();
  const update: Update<ProfileBasics> = (recipe) => {
    updateProfile((profile) => ({
      ...profile,
      basics: recipe(profile.basics),
    }));
  };
  const setOptional =
    (key: "headline" | "email" | "phone" | "location") => (value: string) => {
      update((current) => withOptional(current, key, emptyAsAbsent(value)));
    };

  return (
    <div className="flex flex-col gap-6">
      <FormGrid>
        <TextField
          label="Full name"
          required
          autoComplete="name"
          path={[...PATH, "name"]}
          value={basics.name}
          onChange={(name) => {
            update((current) => ({ ...current, name }));
          }}
        />
        <TextField
          label="Headline"
          hint="A short line under your name, such as Frontend developer. Each CV can have its own."
          path={[...PATH, "headline"]}
          value={basics.headline}
          onChange={setOptional("headline")}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          path={[...PATH, "email"]}
          value={basics.email}
          onChange={setOptional("email")}
        />
        <TextField
          label="Phone"
          type="tel"
          autoComplete="tel"
          path={[...PATH, "phone"]}
          value={basics.phone}
          onChange={setOptional("phone")}
        />
        <TextField
          label="Location"
          hint="City and country is enough."
          path={[...PATH, "location"]}
          value={basics.location}
          onChange={setOptional("location")}
        />
      </FormGrid>
      <PhotoField
        photo={basics.photo}
        path={[...PATH, "photo"]}
        onChange={(photo) => {
          update((current) => withOptional(current, "photo", photo));
        }}
      />
      <Links
        links={basics.links}
        update={(recipe) => {
          update((current) => ({ ...current, links: recipe(current.links) }));
        }}
      />
    </div>
  );
}
