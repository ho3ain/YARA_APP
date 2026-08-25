import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";

/**
 * Shown during initial session restore (AppBootstrap).
 * Pure visual — no logic, no actions.
 */
export function AuthLoadingScreen() {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.colors.background.primary },
      ]}
    >
      <ActivityIndicator size="large" color={theme.colors.action.primary} />
      <Spacer size={16} />
      <AppText variant="bodyMd" color="secondary" align="center">
        در حال بارگذاری...
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
