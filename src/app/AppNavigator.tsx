import { RootNavigator } from "@/navigation/RootNavigator";
import { navigationRef } from "@/navigation/navigationRef";
import { useAppTheme } from "@/theme/useAppTheme";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from "@react-navigation/native";
import React, { useMemo } from "react";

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
