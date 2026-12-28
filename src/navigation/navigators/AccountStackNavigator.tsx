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
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";

import {
  AppearanceScreen,
  ConsentSettingsScreen,
  DataExportScreen,
  HealthConnectScreen,
  NotificationSettingsScreen,
  PreferencesScreen,
  SecuritySettingsScreen,
  SettingsHubScreen,
} from "@/src/features/settings";
import {
  AccountDetailsScreen,
  AppointmentManagementHubScreen,
  CreateCaregiverProfileScreen,
  CreatePatientProfileScreen,
  EditCaregiverProfileScreen,
  EditPatientProfileScreen,
  FollowedItemsScreen,
  MedicalRecordsAndDocumentsScreen,
  OnboardingScreen,
  ProfileHomeScreen,
} from "@/src/features/account/screens";
import { ConnectOptionalScreen } from "@/src/features/onboarding/screens/ConnectOptionalScreen";
import { ProLandingScreen } from "@/src/features/pro/screens/ProLandingScreen";

import { Routes } from "../routes";
import type { AccountStackParamList } from "../types";

const Stack = createNativeStackNavigator<AccountStackParamList>();

export function AccountStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator
      initialRouteName={Routes.Account.Home}
      screenOptions={nativeStackScreenOptions}
    >
      <Stack.Screen
        name={Routes.Account.Onboarding}
        component={OnboardingScreen}
      />
      <Stack.Screen
        name={Routes.Account.ConnectOptional}
        component={ConnectOptionalScreen}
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
        name={Routes.Account.Followed}
        component={FollowedItemsScreen}
      />
      <Stack.Screen
        name={Routes.Account.AppointmentsHub}
        component={AppointmentManagementHubScreen}
      />
      <Stack.Screen
        name={Routes.Account.MedicalRecordsHub}
        component={MedicalRecordsAndDocumentsScreen}
      />
      <Stack.Screen
        name={Routes.Account.Details}
        component={AccountDetailsScreen}
      />
      {/* Settings: one hub and the screens it owns. `Account.Settings` keeps its
          old name so existing deep links and the profile hub's row still land
          somewhere real. */}
      <Stack.Screen name={Routes.Account.Settings} component={SettingsHubScreen} />
      <Stack.Screen name={Routes.Settings.Hub} component={SettingsHubScreen} />
      <Stack.Screen name={Routes.Settings.Appearance} component={AppearanceScreen} />
      <Stack.Screen name={Routes.Settings.Preferences} component={PreferencesScreen} />
      <Stack.Screen
        name={Routes.Settings.Notifications}
        component={NotificationSettingsScreen}
      />
      <Stack.Screen name={Routes.Settings.Security} component={SecuritySettingsScreen} />
      <Stack.Screen name={Routes.Settings.Consents} component={ConsentSettingsScreen} />
      <Stack.Screen name={Routes.Settings.Data} component={DataExportScreen} />
      <Stack.Screen name={Routes.Settings.Health} component={HealthConnectScreen} />
      <Stack.Screen name={Routes.Pro.Landing} component={ProLandingScreen} />
    </Stack.Navigator>
  );
}
