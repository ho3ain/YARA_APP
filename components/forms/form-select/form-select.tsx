import { FormField } from "@/components/forms/form-field";
import { AppText, Card } from "@/components/ui";
import { useTheme } from "@/lib/design/ThemeProvider";
import { Controller, FieldValues } from "react-hook-form";
import { Pressable } from "react-native";
import { FormSelectProps } from "./form-select.types";

export function FormSelect<T extends FieldValues>({
  name,
  control,
  label,
  helperText,
  required,
  options,
  placeholder = "Select an option",
  disabled,
}: FormSelectProps<T>) {
  const theme = useTheme();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const selectedOption = options.find(
          (option) => option.value === field.value,
        );

        return (
          <FormField
            label={label}
            required={required}
            error={fieldState.error?.message}
            helperText={helperText}
          >
            <Pressable
              disabled={disabled}
              onPress={() => {
                // later: open bottom sheet
              }}
            >
              <Card
                style={{
                  padding: theme.spacing.md,
                  borderWidth: 1,
                  borderColor: fieldState.error
                    ? theme.colors.danger
                    : theme.colors.border,
                }}
              >
                <AppText
                  color={
                    selectedOption ? theme.colors.text : theme.colors.textMuted
                  }
                >
                  {selectedOption?.label ?? placeholder}
                </AppText>
              </Card>
            </Pressable>
          </FormField>
        );
      }}
    />
  );
}
