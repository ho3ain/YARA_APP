import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import { Routes } from "../routes";
import type { RootStackParamList } from "../types";

import { AuthNavigator } from "./AuthNavigator";
import { MainTabNavigator } from "./MainTabNavigator";

import { useAuthStore } from "@/src/app/state/authStore";

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!isAuthenticated ? (
        <Stack.Screen name={Routes.Root.Auth} component={AuthNavigator} />
      ) : (
        <Stack.Screen name={Routes.Root.Main} component={MainTabNavigator} />
      )}
    </Stack.Navigator>
  );
}
