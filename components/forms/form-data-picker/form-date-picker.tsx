import { FormField } from "@/components/forms/form-field";
import { AppText, Card } from "@/components/ui";
import { useTheme } from "@/lib/design/ThemeProvider";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Controller, FieldValues } from "react-hook-form";
import { Platform, Pressable } from "react-native";
import { FormDatePickerProps } from "./form-date-picker.types";

export function FormDatePicker<T extends FieldValues>({
  name,
  control,
  label,
  helperText,
  required,
  placeholder = "Select date",
  disabled,
}: FormDatePickerProps<T>) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value = field.value ? new Date(field.value) : null;

        return (
          <FormField
            label={label}
            required={required}
            error={fieldState.error?.message}
            helperText={helperText}
          >
            <Pressable disabled={disabled} onPress={() => setOpen(true)}>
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
                  color={value ? theme.colors.text : theme.colors.textMuted}
                >
                  {value ? value.toLocaleDateString() : placeholder}
                </AppText>
              </Card>
            </Pressable>

            {open ? (
              <DateTimePicker
                value={value ?? new Date()}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(_, selectedDate) => {
                  setOpen(false);
                  if (selectedDate) {
                    field.onChange(selectedDate.toISOString());
                  }
                }}
              />
            ) : null}
          </FormField>
        );
      }}
    />
  );
}
