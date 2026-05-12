import { AppText } from "@/components/ui";
import { useTheme } from "@/lib/design/ThemeProvider";
import { FormFieldErrorProps } from "./form-field-error.types";

export function FormFieldError({ error }: FormFieldErrorProps) {
  const theme = useTheme();

  if (!error) return null;

  return (
    <AppText variant="caption" color={theme.colors.danger}>
      {error}
    </AppText>
  );
}
