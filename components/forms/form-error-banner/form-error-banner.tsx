import { AppText, Card } from "@/components/ui";
import { useTheme } from "@/lib/design/ThemeProvider";
import { styles } from "./form-error-banner.styles";
import { FormErrorBannerProps } from "./form-error-banner.types";

export function FormErrorBanner({ message }: FormErrorBannerProps) {
  const theme = useTheme();

  if (!message) return null;

  return (
    <Card
      style={[
        styles.container,
        {
          borderWidth: 1,
          borderColor: theme.colors.danger,
          backgroundColor: `${theme.colors.danger}15`,
        },
      ]}
    >
      <AppText color={theme.colors.danger}>{message}</AppText>
    </Card>
  );
}
