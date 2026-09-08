import { Spinner } from "@/src/components/ui/Spinner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { StyleSheet, View } from "react-native";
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
      <Spinner size="large"/>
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
