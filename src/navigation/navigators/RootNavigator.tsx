/**
 * RootNavigator — Phase 2 v3 (post auth/account redesign).
 *
 * Auth state machine:
 *   - initializing:                show AuthLoadingScreen
 *   - unauthenticated:             show AuthNavigator
 *   - authenticated + PIN locked:  show PinScreen
 *   - authenticated + onboarding not done: show AccountStackNavigator
 *                                   (initial screen: Account.Onboarding)
 *   - authenticated + onboarding done: show Main App (BottomTabsNavigator)
 *
 * Architecture:
 *   RootNavigator
 *    ├── Root.Loading      → AuthLoadingScreen
 *    ├── Root.Auth         → AuthNavigator
 *    ├── Root.Pin          → PinScreen
 *    ├── Root.Account      → AccountStackNavigator (Onboarding / Create* / Edit* / Home / Settings / Theme)
 *    ├── Root.CareNetwork  → CareNetworkStackNavigator (reachable from Account.Home and Support tab)
 *    └── Root.Main         → BottomTabsNavigator
 *
 * The navigator is re-keyed per phase: when the auth/account state changes,
 * a fresh navigator mounts with a clean state. This guarantees:
 *   - `Account.*` routes only exist while AccountStackNavigator is mounted
 *     (never while the user is on Auth or Main),
 *   - no back-stack leak (e.g. Main → back → Login is impossible),
 *   - initialRoute/initialParams always apply on mount,
 *   - login success / PIN unlock / logout need no manual `navigate()` —
 *     the store-driven phase switch renders the correct navigator itself.
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React, { useEffect } from "react";
import { AppState } from "react-native";

import { useAuthStore } from "@/src/app/state/authStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { usePinStore } from "@/src/app/state/pinStore";
import { AuthLoadingScreen } from "@/src/features/auth/screens";
import { PinScreen } from "@/src/features/auth/screens/PinScreen";
import { Routes } from "../routes";
import type { RootStackParamList } from "../types";
import { AccountStackNavigator } from "./AccountStackNavigator";
import { AuthNavigator } from "./AuthNavigator";
import { BottomTabsNavigator } from "./BottomTabsNavigator";
import { CareNetworkStackNavigator } from "./CareNetworkStackNavigator";

const Stack = createNativeStackNavigator<RootStackParamList>();

type RootPhase = "loading" | "auth" | "pin" | "onboarding" | "main";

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

  // Decide the current phase — drives which navigators are mounted.
  const phase: RootPhase =
    status === "initializing"
      ? "loading"
      : status !== "authenticated"
        ? "auth"
        : isPinEnabled && !isUnlocked
          ? "pin"
          : !onboardingCompleted || isOnboarding
            ? "onboarding"
            : "main";

  return (
    <Stack.Navigator
      // Re-key per phase → fresh navigator state on every state transition.
      key={phase}
      screenOptions={{
        headerShown: false,
      }}
    >
      {phase === "loading" ? (
        <Stack.Screen name={Routes.Root.Loading} component={AuthLoadingScreen} />
      ) : phase === "auth" ? (
        <Stack.Screen name={Routes.Root.Auth} component={AuthNavigator} />
      ) : phase === "pin" ? (
        <Stack.Screen name={Routes.Root.Pin} component={PinScreen} />
      ) : phase === "onboarding" ? (
        <>
          <Stack.Screen
            name={Routes.Root.Account}
            component={AccountStackNavigator}
            initialParams={{ screen: Routes.Account.Onboarding, params: undefined }}
          />
          <Stack.Screen
            name={Routes.Root.CareNetwork}
            component={CareNetworkStackNavigator}
          />
        </>
      ) : (
        <>
          <Stack.Screen name={Routes.Root.Main} component={BottomTabsNavigator} />
          {/*
            Account stack stays reachable from Main (person icon in the Today
            header) so a profile that was skipped during onboarding
            ("بعدن ثبت میکنم") can be completed later.
          */}
          <Stack.Screen
            name={Routes.Root.Account}
            component={AccountStackNavigator}
            initialParams={{ screen: Routes.Account.Home, params: undefined }}
          />
          <Stack.Screen
            name={Routes.Root.CareNetwork}
            component={CareNetworkStackNavigator}
          />
        </>
      )}
    </Stack.Navigator>
  );
}
