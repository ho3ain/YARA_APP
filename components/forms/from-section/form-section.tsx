import { Stack } from "@/components/foundation";
import { AppText, Card } from "@/components/ui";
import { useTheme } from "@/lib/design/ThemeProvider";
import { View } from "react-native";
import { styles } from "./form-section.styles";
import { FormSectionProps } from "./form-section.types";

export function FormSection({
  title,
  description,
  children,
}: FormSectionProps) {
  const theme = useTheme();

  return (
    <Card style={styles.container}>
      <Stack spacing={theme.spacing.md}>
        {title ? (
          <View>
            <AppText variant="subtitle">{title}</AppText>
            {description ? (
              <View style={{ marginTop: theme.spacing.xs }}>
                <AppText variant="caption" color={theme.colors.textMuted}>
                  {description}
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}

        {children}
      </Stack>
    </Card>
  );
}
