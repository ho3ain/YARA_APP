/**
 * RootNavigator — Phase 2 v3 (post auth/account redesign) + Profile hub.
 *
 * Auth state machine:
 *   - initializing:                show AuthLoadingScreen
 *   - unauthenticated + intro unseen (device): show IntroScreen (Phase 8 first-run)
 *   - unauthenticated:             show AuthNavigator
 *   - authenticated + PIN locked:  show PinScreen
 *   - authenticated + onboarding not done: show AccountStackNavigator
 *                                   (initial screen: Account.Onboarding)
 *   - authenticated + onboarding done: show Main App (BottomTabsNavigator)
 *
 * Architecture:
 *   RootNavigator
 *    ├── Root.Loading      → AuthLoadingScreen
 *    ├── Root.Intro        → IntroScreen (three screens, skippable; once per device)
 *    ├── Root.Auth         → AuthNavigator
 *    ├── Root.Pin          → PinScreen
 *    ├── Root.Account      → AccountStackNavigator (Onboarding / Create* / Edit* /
 *    │                       Home = Profile hub / Details / Settings / Theme / Pro)
 *    ├── Root.CareNetwork  → CareNetworkStackNavigator (reachable from the hub and Support)
 *    ├── Root.Progress     → ProgressStackNavigator (full-screen flow from the hub)
 *    ├── Root.Content      → ContentStackNavigator (For You / article / saved / journeys)
 *    └── Root.Main         → BottomTabsNavigator (Today / Support / Treatment / Profile)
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

import { resolveRootPhase } from "./rootPhase";
import { useAuthStore } from "@/src/app/state/authStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { usePinStore } from "@/src/app/state/pinStore";
import { AuthLoadingScreen } from "@/src/features/auth/screens";
import { PinScreen } from "@/src/features/auth/screens/PinScreen";
import { IntroScreen } from "@/src/features/onboarding/screens/IntroScreen";
import { useIntroStore } from "@/src/features/onboarding/state/introStore";
import { Routes } from "../routes";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import type { RootStackParamList } from "../types";
import { AccountStackNavigator } from "./AccountStackNavigator";
import { AuthNavigator } from "./AuthNavigator";
import { BottomTabsNavigator } from "./BottomTabsNavigator";
import { CareNetworkStackNavigator } from "./CareNetworkStackNavigator";
import { CompanionStackNavigator } from "./CompanionStackNavigator";
import { ContentStackNavigator } from "./ContentStackNavigator";
import { ConsultationStackNavigator } from "./ConsultationStackNavigator";
import { ProfessionalsStackNavigator } from "./ProfessionalsStackNavigator";
import { ProgressStackNavigator } from "./ProgressStackNavigator";
import { CommunityStackNavigator } from "./CommunityStackNavigator";
import { NotificationsCenterScreen } from "@/src/features/notifications/screens/NotificationsCenterScreen";
import { ProviderRegistrationScreen } from "@/src/features/provider-registration/ProviderRegistrationScreen";

import { HealthHubsStackNavigator } from "./HealthHubsStackNavigator";

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  const status = useAuthStore((s) => s.status);
  const onboardingCompleted = useAccountStore((s) => s.onboardingCompleted);
  const isOnboarding = useAccountStore((s) => s.isOnboarding);
  const introSeen = useIntroStore((s) => s.seen);

  const { isPinEnabled, isUnlocked, checkPinStatus, lockApp } = usePinStore();

  useEffect(() => {
    // The app-lock endpoint is protected. Checking on mount alone produced
    // an unauthenticated request during startup and missed the later
    // transition from the auth flow into an authenticated session.
    if (status === "authenticated") {
      void checkPinStatus();
    }
  }, [checkPinStatus, status]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "background" || nextAppState === "inactive") {
        lockApp();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [lockApp]);

  // Decide the current phase — drives which navigators are mounted.
  const phase = resolveRootPhase({
    authStatus: status,
    introSeen,
    isPinEnabled,
    isUnlocked,
    onboardingCompleted,
    isOnboarding,
  });

  return (
    <Stack.Navigator
      // Re-key per phase → fresh navigator state on every state transition.
      key={phase}
      screenOptions={nativeStackScreenOptions}
    >
      {phase === "loading" ? (
        <Stack.Screen
          name={Routes.Root.Loading}
          component={AuthLoadingScreen}
        />
      ) : phase === "intro" ? (
        <Stack.Screen name={Routes.Root.Intro} component={IntroScreen} />
      ) : phase === "auth" ? (
        <Stack.Screen name={Routes.Root.Auth} component={AuthNavigator} />
      ) : phase === "pin" ? (
        <Stack.Screen name={Routes.Root.Pin} component={PinScreen} />
      ) : phase === "onboarding" ? (
        <>
          <Stack.Screen
            name={Routes.Root.Account}
            component={AccountStackNavigator}
            initialParams={{
              screen: Routes.Account.Onboarding,
              params: undefined,
            }}
          />
          {/*
            Progress is mounted in both phases for one reason: the hub can be
            reached before onboarding is finished (a role with no profile form, or
            a profile that exists while the flag is still off), and a card that
            offers «مشاهده وضعیت کامل درمان» must never navigate into a route that
            is not mounted — see the phase rule in `routes.ts`.
          */}
          <Stack.Screen
            name={Routes.Root.Progress}
            component={ProgressStackNavigator}
          />
          <Stack.Screen
            name={Routes.Root.CareNetwork}
            component={CareNetworkStackNavigator}
          />
          <Stack.Screen
            name={Routes.Root.Consultation}
            component={ConsultationStackNavigator}
          />
        </>
      ) : (
        <>
          <Stack.Screen
            name={Routes.Root.Main}
            component={BottomTabsNavigator}
          />
          {/*
            The account stack is NOT mounted here: during "main" it is the
            Profile tab itself (see BottomTabsNavigator), so the hub, its edit
            flows and the settings live inside the tab bar's tree — one
            implementation, one route for each screen.
          */}
          {/*
            Progress is a full-screen flow opened from the hub. It used to be a
            bottom tab; keeping it outside the tab tree is what preserves its
            "no chrome, focus on the report" feel without a second Progress.
          */}
          <Stack.Screen
            name={Routes.Root.Progress}
            component={ProgressStackNavigator}
          />
          <Stack.Screen
            name={Routes.Root.CareNetwork}
            component={CareNetworkStackNavigator}
          />
          <Stack.Screen
            name={Routes.Root.Companion}
            component={CompanionStackNavigator}
          />
          {/*
            Content is a full-screen flow reached from Today's «برای شما» module and from
            any slot inside an article. It is mounted only in the main phase on purpose:
            during onboarding there is no Today to open it from, and a content feed needs a
            session with health data behind it to answer with anything at all.
          */}
          <Stack.Screen
            name={Routes.Root.Content}
            component={ContentStackNavigator}
          />
          {/*
            Consultation is a full-screen flow opened ONLY from the Support
            tab gateway (owner decision). It is mounted in the main phase so
            the gateway can never navigate into an unmounted route; the
            onboarding-phase mount above keeps deep links phase-safe.
          */}
          <Stack.Screen
            name={Routes.Root.Consultation}
            component={ConsultationStackNavigator}
          />
          <Stack.Screen
            name={Routes.Root.HealthHubs}
            component={HealthHubsStackNavigator}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name={Routes.Root.Professionals}
            component={ProfessionalsStackNavigator}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name={Routes.Root.Community}
            component={CommunityStackNavigator}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name={Routes.Root.Notifications}
            component={NotificationsCenterScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name={Routes.Root.ProviderRegistration}
            component={ProviderRegistrationScreen}
            options={{ headerShown: false }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}
