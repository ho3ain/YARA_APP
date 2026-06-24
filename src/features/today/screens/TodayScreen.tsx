import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

export function TodayScreen() {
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
          امروز
        </AppText>

        <AppText
          variant="bodyMd"
          color="secondary"
          align="center"
          style={{ marginTop: theme.spacing.sm }}
        >
          صفحه امروز
        </AppText>

        <AppText
          variant="captionMd"
          color="tertiary"
          align="center"
          style={{ marginTop: theme.spacing.xs }}
        >
          برنامه‌ها و مراقبت‌های امروز شما اینجا نمایش داده می‌شوند.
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
