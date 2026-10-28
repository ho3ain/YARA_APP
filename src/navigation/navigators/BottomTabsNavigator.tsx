import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import React, { useMemo } from "react";
import type { ComponentType } from "react";
import { Platform } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";

import { Routes } from "../routes";
import { resolveFontFamily } from "@/src/constants/fonts";
import type { MainTabParamList } from "../types";
import {
  MAIN_TAB_BAR_DIRECTION,
  MAIN_TABS,
  mainTabIcon,
  type MainTabRoute,
} from "../mainTabs";

import { AccountStackNavigator } from "./AccountStackNavigator";
import { SupportStackNavigator } from "./SupportStackNavigator";
import { TodayStackNavigator } from "./TodayStackNavigator";
import { useUnreadCount } from "@/src/features/notifications/hooks/useNotifications";
import { TreatmentStackNavigator } from "./TreatmentStackNavigator";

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

export function BottomTabsNavigator() {
  // §28/A — app-level unread count for the Today tab badge.
  const { data: unreadCount = 0 } = useUnreadCount();
  const theme = useAppTheme();

  const tabBarStyle = useMemo(
    () => ({
      flexDirection: MAIN_TAB_BAR_DIRECTION,
      height: Platform.OS === "ios" ? 88 : 64,
      paddingBottom: Platform.OS === "ios" ? 28 : 10,
      paddingTop: 8,
      backgroundColor: theme.colors.background.surface,
      borderTopColor: theme.colors.border.secondary,
      borderTopWidth: 1,
    }),
    [theme.colors.background.surface, theme.colors.border.primary],
  );

  return (
    <Tab.Navigator
      initialRouteName={Routes.Tabs.Today}
      screenOptions={({ route }) => ({
        headerShown: false,
        animation: "fade",
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: theme.colors.action.primary,
        tabBarInactiveTintColor: theme.colors.text.tertiary,
        tabBarStyle,
        tabBarLabelStyle: {
          // P0 §37: tab labels = Label token weight (500), real per-weight
          // family via the central resolver.
          fontFamily: resolveFontFamily(
            "persian",
            theme.typography.label.sm.fontWeight,
          ),
          fontSize: theme.typography.label.sm.fontSize,
          fontWeight: theme.typography.label.sm.fontWeight,
        },
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons
            name={mainTabIcon(route.name, focused)}
            size={size}
            color={color}
          />
        ),
      })}
    >
      {MAIN_TABS.map((tab) => (
        <Tab.Screen
          key={tab.route}
          name={tab.route}
          component={TAB_COMPONENTS[tab.route]}
          options={
            // §28/A — the Today tab is also the notification center's door, so
            // it carries the app-level unread badge (same query the in-screen
            // header uses; hidden entirely at zero — no decorative dot).
            tab.route === Routes.Tabs.Today
              ? { tabBarLabel: tab.label, tabBarBadge: unreadCount > 0 ? unreadCount : undefined }
              : { tabBarLabel: tab.label }
          }
        />
      ))}
    </Tab.Navigator>
  );
}
