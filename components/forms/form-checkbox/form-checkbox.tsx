import { FormField } from "@/components/forms/form-field";
import { Checkbox } from "@/components/ui";
import { Controller, FieldValues } from "react-hook-form";
import { FormCheckboxProps } from "./form-checkbox.types";

export function FormCheckbox<T extends FieldValues>({
  name,
  control,
  label,
  helperText,
  required,
  disabled,
}: FormCheckboxProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FormField
          label={label}
          required={required}
          error={fieldState.error?.message}
          helperText={helperText}
        >
          <Checkbox
            checked={!!field.value}
            onChange={field.onChange}
            disabled={disabled}
          />
        </FormField>
      )}
    />
  );
}
