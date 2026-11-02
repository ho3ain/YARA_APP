import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import React, { useMemo } from "react";
import type { ComponentType } from "react";

import { useAppTheme } from "@/src/theme/useAppTheme";

import { Routes } from "../routes";
import type { MainTabParamList } from "../types";
import { MAIN_TABS, type MainTabRoute } from "../mainTabs";

import { AccountStackNavigator } from "./AccountStackNavigator";
import { SupportStackNavigator } from "./SupportStackNavigator";
import { TodayStackNavigator } from "./TodayStackNavigator";
import { TreatmentStackNavigator } from "./TreatmentStackNavigator";
import { MainTabBar } from "../MainTabBar";
import { hidesTabBarForMedicationStep } from "../medicationFlowTabVisibility";
import { hidesTabBarForSettings } from "../settingsTabVisibility";

const Tab = createBottomTabNavigator<MainTabParamList>();

/**
 * Every tab's screen, keyed by the route name `MAIN_TABS` declares.
 *
 * The order of the bar itself comes from `MAIN_TABS` (see
 * `src/navigation/mainTabs.ts`) so the visual RTL order, the a11y order and the
 * route names live in exactly one place.
 */
const TAB_COMPONENTS: Record<MainTabRoute, ComponentType> = {
  [Routes.Tabs.Today]: TodayStackNavigator,
  [Routes.Tabs.Support]: SupportStackNavigator,
  [Routes.Tabs.Treatment]: TreatmentStackNavigator,
  [Routes.Tabs.Profile]: AccountStackNavigator,
};

/**
 * The tab shell.
 *
 * `tabBar` is the app's own `MainTabBar` — one implementation that owns the
 * height, safe-area handling, icon size, label typography, spacing, colours and
 * active state. No screen can influence any of them: the navigator only decides
 * which destination is active.
 *
 * The previous configuration set `height`/`paddingBottom` per platform inside
 * every screen's `screenOptions`, so the bar was 88dp on iOS (inset baked in)
 * and 64dp on Android (inset added on top) — the variable-height defect this
 * replaces.
 */
export function BottomTabsNavigator() {
  const theme = useAppTheme();

  const screenOptions = useMemo(
    () => ({
      headerShown: false,
      animation: "fade" as const,
      // Colours are read by MainTabBar from the theme directly; these two are
      // kept for any nested navigator that still queries the tab options.
      tabBarActiveTintColor: theme.colors.action.primary,
      tabBarInactiveTintColor: theme.colors.text.tertiary,
    }),
    [theme.colors.action.primary, theme.colors.text.tertiary],
  );

  return (
    <Tab.Navigator
      initialRouteName={Routes.Tabs.Today}
      screenOptions={screenOptions}
      tabBar={(props) => {
        const route = props.state.routes[props.state.index];
        return hidesTabBarForMedicationStep(route) || hidesTabBarForSettings(route)
          ? null
          : <MainTabBar {...props} />;
      }}
    >
      {MAIN_TABS.map((tab) => (
        <Tab.Screen
          key={tab.route}
          name={tab.route}
          component={TAB_COMPONENTS[tab.route]}
          options={{ tabBarLabel: tab.label }}
        />
      ))}
    </Tab.Navigator>
  );
}
