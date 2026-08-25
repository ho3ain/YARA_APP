import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { useAuthStore } from "@/src/app/state/authStore";
import { AuthLoadingScreen } from "@/src/features/auth/screens";
import { Routes } from "../routes";
import type { RootStackParamList } from "../types";
import { AuthNavigator } from "./AuthNavigator";
import { BottomTabsNavigator } from "./BottomTabsNavigator";

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const status = useAuthStore((s) => s.status);

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      {status === "initializing" ? (
        <Stack.Screen
          name={Routes.Root.Onboarding}
          component={AuthLoadingScreen}
        />
      ) : status === "authenticated" ? (
        <Stack.Screen
          name={Routes.Root.Main}
          component={BottomTabsNavigator}
        />
      ) : (
        <Stack.Screen name={Routes.Root.Auth} component={AuthNavigator} />
      )}
    </Stack.Navigator>
  );
}
