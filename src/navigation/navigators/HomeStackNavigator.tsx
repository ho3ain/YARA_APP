import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import { Routes } from "../routes";
import type { HomeStackParamList } from "../types";

const Stack = createNativeStackNavigator<HomeStackParamList>();

export function HomeStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name={Routes.Home.Dashboard} component={() => null} />

      <Stack.Screen name={Routes.Home.Notifications} component={() => null} />

      <Stack.Screen name={Routes.Home.Dashboard} component={DevScreen} />
    </Stack.Navigator>
  );
}
