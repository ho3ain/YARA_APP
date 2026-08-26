import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  LinkingOptions,
} from "@react-navigation/native";
import React, { useMemo } from "react";
import * as Linking from 'expo-linking';

import { navigationRef } from "@/src/navigation/navigationRef";
import { RootNavigator } from "@/src/navigation/navigators/RootNavigator";
import { useAppTheme } from "@/src/theme/useAppTheme";

const linking: LinkingOptions<any> = {
  prefixes: [Linking.createURL('/'), 'salamat://'],
  config: {
    screens: {
      "Root.Main": {
        screens: {
          "Tabs.Today": {
            screens: {
              "Today.ReminderDetail": "today/reminder/:occurrenceId",
            }
          }
        }
      }
    }
  }
};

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
    </NavigationContainer>
  );
}
