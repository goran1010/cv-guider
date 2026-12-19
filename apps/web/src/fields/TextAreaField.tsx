import { inputClass } from "./FieldFrame.tsx";
import { FieldShell, type FieldProps } from "./FieldShell.tsx";

interface TextAreaFieldProps extends FieldProps {
  value: string | undefined;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
}

export function TextAreaField({
  value,
  onChange,
  rows = 3,
  placeholder,
  ...field
}: TextAreaFieldProps) {
  return (
    <FieldShell value={value} {...field}>
      {({ id, describedBy, invalid, onBlur }) => (
        <textarea
          id={id}
          rows={rows}
          className={`${inputClass} field-sizing-content max-h-96 min-h-16`}
          value={value ?? ""}
          placeholder={placeholder}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onBlur={onBlur}
          onChange={(event) => {
            onChange(event.currentTarget.value);
          }}
        />
      )}
    </FieldShell>
  );
}
