import { FormField } from "@/components/forms/form-field";
import { Input } from "@/components/ui";
import { Controller, FieldValues } from "react-hook-form";
import { FormInputProps } from "./form-input.types";

export function FormInput<T extends FieldValues>({
  name,
  control,
  rules,
  label,
  helperText,
  required,
  ...inputProps
}: FormInputProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => (
        <FormField
          label={label}
          required={required}
          error={fieldState.error?.message}
          helperText={helperText}
          touched={fieldState.isTouched}
          dirty={fieldState.isDirty}
        >
          <Input
            label={undefined}
            helperText={undefined}
            {...inputProps}
            value={(field.value ?? "").toString()}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        </FormField>
      )}
    />
  );
}
