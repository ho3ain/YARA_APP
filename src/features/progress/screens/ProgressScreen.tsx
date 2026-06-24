import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

export function ProgressScreen() {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background.primary,
          padding: theme.spacing.lg,
        },
      ]}
    >
      <View style={styles.content}>
        <AppText variant="headingLg" color="primary" align="center">
          پیشرفت
        </AppText>

        <AppText
          variant="bodyMd"
          color="secondary"
          align="center"
          style={{ marginTop: theme.spacing.sm }}
        >
          صفحه پیشرفت
        </AppText>

        <AppText
          variant="captionMd"
          color="tertiary"
          align="center"
          style={{ marginTop: theme.spacing.xs }}
        >
          روند درمان، فعالیت‌ها و وضعیت کلی شما اینجا نمایش داده می‌شود.
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
