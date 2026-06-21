import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import { Routes } from "../routes";
import type { ProfileStackParamList } from "../types";

const Stack = createNativeStackNavigator<ProfileStackParamList>();

export function ProfileStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name={Routes.Profile.ProfileHome} component={() => null} />

      <Stack.Screen name={Routes.Profile.Settings} component={() => null} />

      <Stack.Screen name={Routes.Profile.Theme} component={() => null} />
    </Stack.Navigator>
  );
}
