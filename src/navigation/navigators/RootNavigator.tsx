/**
 * RootNavigator — Phase 2 v3.
 *
 * Auth state machine:
 *   - initializing: show AuthLoading
 *   - authenticated + onboarding not done: show AccountStack with Onboarding
 *   - authenticated + onboarding done: show Main App (BottomTabs)
 *   - unauthenticated: show AuthNavigator
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { useAuthStore } from "@/src/app/state/authStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { AuthLoadingScreen } from "@/src/features/auth/screens";
import { OnboardingScreen } from "@/src/features/account/screens";
import { Routes } from "../routes";
import type { RootStackParamList } from "../types";
import { AuthNavigator } from "./AuthNavigator";
import { BottomTabsNavigator } from "./BottomTabsNavigator";

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const status = useAuthStore((s) => s.status);
  const onboardingCompleted = useAccountStore((s) => s.onboardingCompleted);
  const isOnboarding = useAccountStore((s) => s.isOnboarding);
  const accountInfo = useAccountStore((s) => s.accountInfo);

  // Decide which screen to show
  let initialRoute: keyof RootStackParamList = Routes.Root.Auth;
  if (status === "initializing") {
    initialRoute = Routes.Root.Onboarding;
  } else if (status === "authenticated") {
    if (!onboardingCompleted || isOnboarding) {
      initialRoute = Routes.Root.Onboarding;
    } else {
      initialRoute = Routes.Root.Main;
    }
  }

  return (
    <Stack.Navigator
      initialRouteName={initialRoute}
      screenOptions={{
        headerShown: false,
      }}
    >
      {status === "initializing" ? (
        <Stack.Screen
          name={Routes.Root.Onboarding}
          component={AuthLoadingScreen}
        />
      ) : status === "authenticated" && (!onboardingCompleted || isOnboarding) ? (
        <Stack.Screen
          name={Routes.Root.Onboarding}
          component={OnboardingScreen}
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
