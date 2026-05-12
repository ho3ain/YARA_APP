import { FormField } from "@/components/forms/form-field";
import { Input } from "@/components/ui";
import { Controller, FieldValues } from "react-hook-form";
import { FormTextareaProps } from "./form-textarea.types";

export function FormTextarea<T extends FieldValues>({
  name,
  control,
  rules,
  label,
  helperText,
  required,
  numberOfLines = 4,
  ...inputProps
}: FormTextareaProps<T>) {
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
        >
          <Input
            label={undefined}
            helperText={undefined}
            {...inputProps}
            multiline
            textAlignVertical="top"
            numberOfLines={numberOfLines}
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
