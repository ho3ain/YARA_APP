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

/**
 * PD-12 — the deep-link scheme contract, decided explicitly (not silently):
 *
 *   - `salamat://` is the PRODUCT scheme: every payload the app or backend
 *     emits (notification `deep_link`, share text) uses it, and it is what
 *     product copy and tests reference.
 *   - `patienntapp` is the BUILD scheme (app.json `scheme`); `Linking.createURL`
 *     resolves to it, so both are registered and both open the app. It is not
 *     removable without breaking the OS-level scheme the binary was built with.
 *
 * No route is defined twice; the config below is the single map. Content has
 * no deep-link route yet (the backend emits no content links) — adding one is
 * a contract change, not a prefix change.
 */
const linking: LinkingOptions<any> = {
  prefixes: [Linking.createURL('/'), 'patienntapp://', 'salamat://'],
  config: {
    screens: {
      "Root.Main": {
        screens: {
          "Tabs.Today": {
            screens: {
              "Today.ReminderDetail": "today/reminder/:occurrenceId",
              "Today.SymptomEntry": "today/symptom/:occurrenceId",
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
