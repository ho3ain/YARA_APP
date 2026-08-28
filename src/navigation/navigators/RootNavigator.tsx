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
import React, { useEffect } from "react";
import { AppState } from "react-native";
import { useAuthStore } from "@/src/app/state/authStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { usePinStore } from "@/src/app/state/pinStore";
import { AuthLoadingScreen } from "@/src/features/auth/screens";
import { PinScreen } from "@/src/features/auth/screens/PinScreen";
import { OnboardingScreen } from "@/src/features/account/screens";
import { Routes } from "../routes";
import type { RootStackParamList } from "../types";
import { AuthNavigator } from "./AuthNavigator";
import { BottomTabsNavigator } from "./BottomTabsNavigator";

const Stack = createNativeStackNavigator<RootStackParamList & { Pin: undefined }>();

export function RootNavigator() {
  const status = useAuthStore((s) => s.status);
  const onboardingCompleted = useAccountStore((s) => s.onboardingCompleted);
  const isOnboarding = useAccountStore((s) => s.isOnboarding);

  const { isPinEnabled, isUnlocked, checkPinStatus, lockApp } = usePinStore();

  useEffect(() => {
    checkPinStatus();

    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "background" || nextAppState === "inactive") {
        lockApp();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [checkPinStatus, lockApp]);

  // Decide which screen to show
  let initialRoute: keyof RootStackParamList | "Pin" = Routes.Root.Auth;
  
  if (status === "initializing") {
    initialRoute = Routes.Root.Onboarding; // Using onboarding as loading route name here (legacy)
  } else if (status === "authenticated") {
    if (isPinEnabled && !isUnlocked) {
      initialRoute = "Pin";
    } else if (!onboardingCompleted || isOnboarding) {
      initialRoute = Routes.Root.Onboarding;
    } else {
      initialRoute = Routes.Root.Main;
    }
  }

  return (
    <Stack.Navigator
      initialRouteName={initialRoute as any}
      screenOptions={{
        headerShown: false,
      }}
    >
      {status === "initializing" ? (
        <Stack.Screen
          name={Routes.Root.Onboarding}
          component={AuthLoadingScreen}
        />
      ) : status === "authenticated" && isPinEnabled && !isUnlocked ? (
        <Stack.Screen
          name="Pin"
          component={PinScreen}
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
