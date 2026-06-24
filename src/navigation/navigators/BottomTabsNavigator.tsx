import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import React from "react";
import { Platform } from "react-native";

import { useAppTheme } from "@/src/theme/useAppTheme";

import { Routes } from "../routes";
import type { MainTabParamList } from "../types";

import { ProgressStackNavigator } from "./ProgressStackNavigator";
import { SupportStackNavigator } from "./SupportStackNavigator";
import { TodayStackNavigator } from "./TodayStackNavigator";
import { TreatmentStackNavigator } from "./TreatmentStackNavigator";

const Tab = createBottomTabNavigator<MainTabParamList>();

type TabIconName = React.ComponentProps<typeof Ionicons>["name"];

function getTabIconName(
  routeName: keyof MainTabParamList,
  focused: boolean,
): TabIconName {
  switch (routeName) {
    case Routes.Tabs.Today:
      return focused ? "calendar" : "calendar-outline";

    case Routes.Tabs.Progress:
      return focused ? "bar-chart" : "bar-chart-outline";

    case Routes.Tabs.Support:
      return focused ? "heart" : "heart-outline";

    case Routes.Tabs.Treatment:
      return focused ? "medical" : "medical-outline";

    default:
      return focused ? "ellipse" : "ellipse-outline";
  }
}

export function BottomTabsNavigator() {
  const theme = useAppTheme();

  return (
    <Tab.Navigator
      initialRouteName={Routes.Tabs.Today}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: theme.colors.action.primary,
        tabBarInactiveTintColor: theme.colors.text.tertiary,
        tabBarStyle: {
          height: Platform.OS === "ios" ? 88 : 64,
          paddingBottom: Platform.OS === "ios" ? 28 : 10,
          paddingTop: 8,
          backgroundColor: theme.colors.background.surface,
          borderTopColor: theme.colors.border.primary,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontFamily: theme.typography.fontFamily.persian,
          fontSize: 12,
          fontWeight: "600",
        },
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons
            name={getTabIconName(route.name, focused)}
            size={size}
            color={color}
          />
        ),
      })}
    >
      <Tab.Screen
        name={Routes.Tabs.Today}
        component={TodayStackNavigator}
        options={{ tabBarLabel: "امروز" }}
      />

      <Tab.Screen
        name={Routes.Tabs.Progress}
        component={ProgressStackNavigator}
        options={{ tabBarLabel: "پیشرفت" }}
      />

      <Tab.Screen
        name={Routes.Tabs.Support}
        component={SupportStackNavigator}
        options={{ tabBarLabel: "پشتیبانی" }}
      />

      <Tab.Screen
        name={Routes.Tabs.Treatment}
        component={TreatmentStackNavigator}
        options={{ tabBarLabel: "درمان" }}
      />
    </Tab.Navigator>
  );
}
