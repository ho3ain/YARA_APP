import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";
import React, { useMemo } from "react";
import type { ComponentType } from "react";

import { useAppTheme } from "@/src/theme/useAppTheme";

import { Routes } from "../routes";
import type { MainTabParamList } from "../types";
import { MAIN_TABS, type MainTabRoute } from "../mainTabs";

import { AccountStackNavigator } from "./AccountStackNavigator";
import { CommunityStackNavigator } from "./CommunityStackNavigator";
import { SupportStackNavigator } from "./SupportStackNavigator";
import { TodayStackNavigator } from "./TodayStackNavigator";
import { TreatmentStackNavigator } from "./TreatmentStackNavigator";
import { MainTabBar } from "../MainTabBar";

import { SETTINGS_DETAIL_ROUTES } from "../settingsTabVisibility";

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
  [Routes.Tabs.Explore]: CommunityStackNavigator,
  [Routes.Tabs.Support]: SupportStackNavigator,
  [Routes.Tabs.Treatment]: TreatmentStackNavigator,
  [Routes.Tabs.Profile]: AccountStackNavigator,
};

const TAB_ROOT_AND_SETTINGS_ROUTES = new Set<string>([
  Routes.Today.Home,
  Routes.Community.Feed,
  Routes.Community.Discovery,
  Routes.Treatment.Home,
  Routes.Support.Home,
  Routes.Account.Home,
  Routes.Account.Settings,
  Routes.Treatment.Settings,
  ...SETTINGS_DETAIL_ROUTES,
]);

/**
 * The tab shell.
 *
 * `tabBar` is the app's own `MainTabBar` — one implementation that owns the
 * height, safe-area handling, icon size, label typography, spacing, colours and
 * active state.
 */
export function BottomTabsNavigator() {
  const theme = useAppTheme();

  const screenOptions = useMemo(
    () => ({
      headerShown: false,
      animation: "fade" as const,
      tabBarActiveTintColor: theme.colors.action.primary,
      tabBarInactiveTintColor: theme.colors.text.tertiary,
    }),
    [theme.colors.action.primary, theme.colors.text.tertiary],
  );

  return (
    <Tab.Navigator
      initialRouteName={Routes.Tabs.Today}
      screenOptions={screenOptions}
      tabBar={(props) => <MainTabBar {...props} />}
    >
      {MAIN_TABS.map((tab) => (
        <Tab.Screen
          key={tab.route}
          name={tab.route}
          component={TAB_COMPONENTS[tab.route]}
          options={({ route }) => {
            const focusedRoute = getFocusedRouteNameFromRoute(route);
            // Hide the bottom navigation bar on all wizard, pattern, and detail screens
            const hideTabBar =
              focusedRoute !== undefined &&
              !TAB_ROOT_AND_SETTINGS_ROUTES.has(focusedRoute);
            return {
              tabBarLabel: tab.label,
              ...(hideTabBar ? { tabBarStyle: { display: "none" } } : {}),
            };
          }}
        />
      ))}
    </Tab.Navigator>
  );
}
