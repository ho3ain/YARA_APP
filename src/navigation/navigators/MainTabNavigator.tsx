import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import React from "react";

import { Routes } from "../routes";
import type { MainTabParamList } from "../types";

import { HomeStackNavigator } from "./HomeStackNavigator";
import { MedicationStackNavigator } from "./MedicationStackNavigator";
import { ProfileStackNavigator } from "./ProfileStackNavigator";

const Tab = createBottomTabNavigator<MainTabParamList>();

export function MainTabNavigator() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }}>
      <Tab.Screen name={Routes.Tabs.Home} component={HomeStackNavigator} />

      <Tab.Screen
        name={Routes.Tabs.Medications}
        component={MedicationStackNavigator}
      />

      <Tab.Screen
        name={Routes.Tabs.Profile}
        component={ProfileStackNavigator}
      />
    </Tab.Navigator>
  );
}
