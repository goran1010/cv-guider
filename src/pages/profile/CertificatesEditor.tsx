import { newId, type CertificateItem } from "../../core/index.ts";
import { ItemList } from "../../fields/ItemList.tsx";
import { DateField, TextField } from "../../fields/TextField.tsx";
import { emptyAsAbsent, withOptional } from "../../fields/update.ts";
import { FormGrid } from "./FormGrid.tsx";
import { useProfileList } from "./use-profile-list.ts";

type OptionalText = "issuer" | "date" | "url";

export function CertificatesEditor() {
  const list = useProfileList("certificates");

  return (
    <ItemList
      {...list}
      newItem={(): CertificateItem => ({ id: newId("cert"), name: "" })}
      addLabel="Add a certificate"
      emptyText="No certificates yet."
      title={(certificate) => certificate.name || "New certificate"}
      subtitle={(certificate) => certificate.date}
    >
      {(certificate, update, path) => {
        const setOptional = (key: OptionalText) => (value: string) => {
          update((current) => withOptional(current, key, emptyAsAbsent(value)));
        };
        return (
          <FormGrid>
            <TextField
              label="Name"
              required
              path={[...path, "name"]}
              value={certificate.name}
              onChange={(name) => {
                update((current) => ({ ...current, name }));
              }}
            />
            <TextField
              label="Issuer"
              path={[...path, "issuer"]}
              value={certificate.issuer}
              onChange={setOptional("issuer")}
            />
            <DateField
              label="Date"
              path={[...path, "date"]}
              value={certificate.date}
              onChange={setOptional("date")}
            />
            <TextField
              label="Link"
              type="url"
              placeholder="https://"
              hint="Where an employer can check it."
              path={[...path, "url"]}
              value={certificate.url}
              onChange={setOptional("url")}
            />
          </FormGrid>
        );
      }}
    </ItemList>
  );
}
