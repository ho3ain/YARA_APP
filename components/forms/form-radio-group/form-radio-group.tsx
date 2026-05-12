import { FormField } from "@/components/forms/form-field";
import { Row, Stack } from "@/components/foundation";
import { AppText } from "@/components/ui";
import { useTheme } from "@/lib/design/ThemeProvider";
import { Controller, FieldValues } from "react-hook-form";
import { Pressable, View } from "react-native";
import { FormRadioGroupProps } from "./form-radio-group.types";

export function FormRadioGroup<T extends FieldValues>({
  name,
  control,
  label,
  helperText,
  required,
  options,
  direction = "column",
}: FormRadioGroupProps<T>) {
  const theme = useTheme();

  const Layout = direction === "row" ? Row : Stack;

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
          <Layout spacing={theme.spacing.md}>
            {options.map((option) => {
              const selected = field.value === option.value;

              return (
                <Pressable
                  key={option.value}
                  onPress={() => field.onChange(option.value)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: theme.spacing.sm,
                  }}
                >
                  <View
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      borderWidth: 2,
                      borderColor: selected
                        ? theme.colors.primary
                        : theme.colors.border,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {selected ? (
                      <View
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: theme.colors.primary,
                        }}
                      />
                    ) : null}
                  </View>

                  <AppText>{option.label}</AppText>
                </Pressable>
              );
            })}
          </Layout>
        </FormField>
      )}
    />
  );
}
