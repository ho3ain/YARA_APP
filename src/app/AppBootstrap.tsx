import React from "react";
import { ActivityIndicator, View } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { AppNavigator } from "./AppNavigator";
import { useAppBootstrap } from "./bootstrap/useAppBootstrap";

export function AppBootstrap() {
  const { isBootstrapping } = useAppBootstrap();
  const theme = useAppTheme();

  if (isBootstrapping) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: theme.colors.background.primary,
        }}
      >
        <ActivityIndicator size="large" color={theme.colors.action.primary} />
      </View>
    );
  }

  return <AppNavigator />;
}
