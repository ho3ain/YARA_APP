import { FormField } from "@/components/forms/form-field";
import { AppText, Card } from "@/components/ui";
import { useTheme } from "@/lib/design/ThemeProvider";
import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { useMemo, useRef } from "react";
import { Controller, FieldValues } from "react-hook-form";
import { Pressable } from "react-native";
import { FormBottomSheetSelectProps } from "./form-bottom-sheet-select.types";

export function FormBottomSheetSelect<T extends FieldValues>({
  name,
  control,
  label,
  helperText,
  required,
  options,
  placeholder = "Select an option",
  disabled,
  title = "Select",
}: FormBottomSheetSelectProps<T>) {
  const theme = useTheme();
  const bottomSheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ["50%"], []);

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const selectedOption = options.find(
          (option) => option.value === field.value,
        );

        return (
          <>
            <FormField
              label={label}
              required={required}
              error={fieldState.error?.message}
              helperText={helperText}
            >
              <Pressable
                disabled={disabled}
                onPress={() => bottomSheetRef.current?.expand()}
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
                      selectedOption
                        ? theme.colors.text
                        : theme.colors.textMuted
                    }
                  >
                    {selectedOption?.label ?? placeholder}
                  </AppText>
                </Card>
              </Pressable>
            </FormField>

            <BottomSheet
              ref={bottomSheetRef}
              index={-1}
              snapPoints={snapPoints}
              enablePanDownToClose
            >
              <BottomSheetView
                style={{
                  flex: 1,
                  padding: theme.spacing.lg,
                  gap: theme.spacing.md,
                }}
              >
                <AppText variant="subtitle">{title}</AppText>

                {options.map((option) => {
                  const selected = option.value === field.value;

                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => {
                        field.onChange(option.value);
                        bottomSheetRef.current?.close();
                      }}
                      style={{
                        paddingVertical: theme.spacing.sm,
                      }}
                    >
                      <AppText
                        color={
                          selected ? theme.colors.primary : theme.colors.text
                        }
                      >
                        {option.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </BottomSheetView>
            </BottomSheet>
          </>
        );
      }}
    />
  );
}
