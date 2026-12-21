import { useState, type ReactNode } from "react";
import { useIssues, type IssuePath } from "../../customHooks/useWorkspace.ts";
import { FieldFrame, type FieldControl } from "./FieldFrame.tsx";
import { useFieldNotes } from "../../contextData/FieldNotesContext.ts";

export interface FieldProps {
  label: string;
  path: IssuePath;
  hint?: string;
  required?: boolean;
}

interface FieldShellProps extends FieldProps {
  value: string | undefined;
  children: (control: FieldControl & { onBlur: () => void }) => ReactNode;
}

// a field of the workspace, which shows the workspace's issues at its path. Blank
// required fields stay quiet until the user has been in them; everything else that's
// wrong shows as soon as there's text
export function FieldShell({
  path,
  value,
  children,
  ...frame
}: FieldShellProps) {
  const [touched, setTouched] = useState(false);
  const blank = (value ?? "").trim() === "";
  const notes = useFieldNotes().at(path);
  const messages = useIssues()
    .at(path)
    .map((issue) => (blank ? "Required" : issue.message));

  return (
    <FieldFrame
      {...frame}
      messages={!blank || touched ? [...new Set(messages)] : []}
      notes={notes}
    >
      {(control) =>
        children({
          ...control,
          onBlur: () => {
            setTouched(true);
          },
        })
      }
    </FieldFrame>
  );
}
