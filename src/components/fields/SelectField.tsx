import { inputClass } from "./FieldFrame.tsx";
import { FieldShell, type FieldProps } from "./FieldShell.tsx";

interface SelectFieldProps<Value extends string> extends FieldProps {
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
}

export function SelectField<Value extends string>({
  value,
  options,
  onChange,
  ...field
}: SelectFieldProps<Value>) {
  return (
    <FieldShell value={value} required {...field}>
      {({ id, describedBy, invalid, onBlur }) => (
        <select
          id={id}
          className={`${inputClass} max-w-60`}
          value={value}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          onBlur={onBlur}
          onChange={(event) => {
            const option = options.find(
              (candidate) => candidate.value === event.currentTarget.value,
            );
            if (option) onChange(option.value);
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}
