import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import { Routes } from "../routes";
import type { RootStackParamList } from "../types";
import { BottomTabsNavigator } from "./BottomTabsNavigator";

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator
      initialRouteName={Routes.Root.Main}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name={Routes.Root.Main} component={BottomTabsNavigator} />
    </Stack.Navigator>
  );
}
