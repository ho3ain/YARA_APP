/**
 * AccountStackNavigator — Phase 2 v3.
 *
 * Replaces the old ProfileStack. Contains:
 *   - Onboarding flow
 *   - Account Home
 *   - Settings + Theme
 *   - Edit Patient / Caregiver profile
 *
 * Note: Care Network is a SEPARATE top-level stack, not nested here.
 * Navigation to Care Network happens from Account.Home via root navigation.
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { Routes } from "../routes";
import type { AccountStackParamList } from "../types";
import {
  AccountHomeScreen,
  AccountSettingsScreen,
  CreateCaregiverProfileScreen,
  CreatePatientProfileScreen,
  EditCaregiverProfileScreen,
  EditPatientProfileScreen,
  OnboardingScreen,
  ThemeSettingsScreen,
} from "@/src/features/account/screens";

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
      <Stack.Screen
        name={Routes.Account.Home}
        component={AccountHomeScreen}
      />
      <Stack.Screen
        name={Routes.Account.Settings}
        component={AccountSettingsScreen}
      />
      <Stack.Screen
        name={Routes.Account.Theme}
        component={ThemeSettingsScreen}
      />
    </Stack.Navigator>
  );
}
