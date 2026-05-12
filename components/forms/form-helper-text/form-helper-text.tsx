import { AppText } from "@/components/ui";
import { useTheme } from "@/lib/design/ThemeProvider";
import { FormHelperTextProps } from "./form-helper-text.types";

export function FormHelperText({ text }: FormHelperTextProps) {
  const theme = useTheme();

  if (!text) return null;

  return (
    <AppText variant="caption" color={theme.colors.textMuted}>
      {text}
    </AppText>
  );
}
