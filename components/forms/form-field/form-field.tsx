import { FormFieldError } from "@/components/forms/form-field-error/form-field-error";
import { FormHelperText } from "@/components/forms/form-helper-text/form-helper-text";
import { AppText } from "@/components/ui";
import { useTheme } from "@/lib/design/ThemeProvider";
import { View } from "react-native";
import { styles } from "./form-field.styles";
import { FormFieldProps } from "./form-field.types";

export function FormField({
  label,
  required,
  error,
  helperText,
  children,
}: FormFieldProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {label ? (
        <View style={{ marginBottom: theme.spacing.xs }}>
          <AppText variant="body">
            {label}
            {required ? (
              <AppText color={theme.colors.danger}> *</AppText>
            ) : null}
          </AppText>
        </View>
      ) : null}

      {children}

      <View style={{ marginTop: theme.spacing.xs }}>
        {error ? (
          <FormFieldError error={error} />
        ) : (
          <FormHelperText text={helperText} />
        )}
      </View>
    </View>
  );
}
