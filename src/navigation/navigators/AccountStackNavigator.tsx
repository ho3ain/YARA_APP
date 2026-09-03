/**
 * AccountStackNavigator — Phase 2 v3, + the Profile hub.
 *
 * This is the account/profile area, mounted in exactly one place at a time:
 *   - while the onboarding phase is active, as `Root.Account` (initial route:
 *     `Account.Onboarding`);
 *   - once onboarding is done, as the **Profile bottom tab** — its initial route
 *     `Account.Home` is the hub, so the tab opens straight onto it.
 *
 * Contents: onboarding, create/edit patient + caregiver profiles, the hub,
 * account details, settings + theme, and the Salamat Pro landing page.
 *
 * Note: Care Network is a separate top-level stack (`Root.CareNetwork`), reached
 * from the account details screen and from the Support tab. Progress is
 * `Root.Progress`, also pushed over `Root.Main` — see `RootNavigator`.
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import {
  AccountDetailsScreen,
  AccountSettingsScreen,
  CreateCaregiverProfileScreen,
  CreatePatientProfileScreen,
  EditCaregiverProfileScreen,
  EditPatientProfileScreen,
  OnboardingScreen,
  ProfileHomeScreen,
  ThemeSettingsScreen,
} from "@/src/features/account/screens";
import { ProLandingScreen } from "@/src/features/pro/screens/ProLandingScreen";

import { Routes } from "../routes";
import type { AccountStackParamList } from "../types";

const Stack = createNativeStackNavigator<AccountStackParamList>();

export function AccountStackNavigator() {
  return (
    <Stack.Navigator
      initialRouteName={Routes.Account.Home}
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen
        name={Routes.Account.Onboarding}
        component={OnboardingScreen}
      />
      <Stack.Screen
        name={Routes.Account.CreatePatient}
        component={CreatePatientProfileScreen}
      />
      <Stack.Screen
        name={Routes.Account.EditPatient}
        component={EditPatientProfileScreen}
      />
      <Stack.Screen
        name={Routes.Account.CreateCaregiver}
        component={CreateCaregiverProfileScreen}
      />
      <Stack.Screen
        name={Routes.Account.EditCaregiver}
        component={EditCaregiverProfileScreen}
      />
      <Stack.Screen name={Routes.Account.Home} component={ProfileHomeScreen} />
      <Stack.Screen
        name={Routes.Account.Details}
        component={AccountDetailsScreen}
      />
      <Stack.Screen
        name={Routes.Account.Settings}
        component={AccountSettingsScreen}
      />
      <Stack.Screen name={Routes.Account.Theme} component={ThemeSettingsScreen} />
      <Stack.Screen name={Routes.Pro.Landing} component={ProLandingScreen} />
    </Stack.Navigator>
  );
}
