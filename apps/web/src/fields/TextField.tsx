import { inputClass } from "./FieldFrame.tsx";
import { FieldShell, type FieldProps } from "./FieldShell.tsx";

interface TextFieldProps extends FieldProps {
  value: string | undefined;
  onChange: (value: string) => void;
  type?: "text" | "email" | "tel" | "url";
  placeholder?: string | undefined;
  autoComplete?: string;
  list?: string;
  className?: string;
}

export function TextField({
  value,
  onChange,
  type = "text",
  placeholder,
  autoComplete,
  list,
  className = "",
  ...field
}: TextFieldProps) {
  return (
    <FieldShell value={value} {...field}>
      {({ id, describedBy, invalid, onBlur }) => (
        <input
          id={id}
          type={type}
          className={`${inputClass} ${className}`}
          value={value ?? ""}
          placeholder={placeholder}
          autoComplete={autoComplete ?? "off"}
          list={list}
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

export function DateField(
  props: Omit<TextFieldProps, "placeholder" | "className">,
) {
  return (
    <TextField placeholder="YYYY or YYYY-MM" className="max-w-40" {...props} />
  );
}
