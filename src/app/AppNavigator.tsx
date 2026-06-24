import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from "@react-navigation/native";
import React, { useMemo } from "react";

import { navigationRef } from "@/src/navigation/navigationRef";
import { RootNavigator } from "@/src/navigation/navigators/RootNavigator";
import { useAppTheme } from "@/src/theme/useAppTheme";

export function AppNavigator() {
  const theme = useAppTheme();

  const navigationTheme = useMemo(() => {
    const baseTheme = theme.isDark ? DarkTheme : DefaultTheme;

    return {
      ...baseTheme,
      dark: theme.isDark,
      colors: {
        ...baseTheme.colors,

        primary: theme.colors.action.primary,
        background: theme.colors.background.primary,
        card: theme.colors.background.surface,

        text: theme.colors.text.primary,
        border: theme.colors.border.primary,

        notification: theme.colors.status.error,
      },
    };
  }, [theme]);

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme}>
      <RootNavigator />
    </NavigationContainer>
  );
}
