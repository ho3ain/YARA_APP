import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from "@react-navigation/native";
import React, { useMemo } from "react";

import { linking } from "./linking";
import { navigationRef } from "@/src/navigation/navigationRef";
import { RootNavigator } from "@/src/navigation/navigators/RootNavigator";
import { GlobalPendingBookingBanner } from "@/src/features/consultation/components/GlobalPendingBookingBanner";
import { useAppTheme } from "@/src/theme/useAppTheme";

/**
 * The single deep-link map now lives in `./linking.ts` so its contract can be
 * verified without mounting the whole navigator tree (and so consultation
 * routes stay in one place). See that file for the scheme decision.
 */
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
    <NavigationContainer ref={navigationRef} theme={navigationTheme} linking={linking}>
      <RootNavigator />
      <GlobalPendingBookingBanner />
    </NavigationContainer>
  );
}
