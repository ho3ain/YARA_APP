/**
 * CareNetworkStackNavigator — Phase 2 v3.
 *
 * Generic Connection Stack (Caregiver = first use case).
 * Contains:
 *   - Home (list)
 *   - Permissions (Patient creates request)
 *   - Code (Patient shows 6-digit + QR)
 *   - EnterCode (Caregiver enters code)
 *   - ScanQR (Caregiver scans QR)
 *   - Confirmation (identity check + accept/reject)
 *   - Detail (view)
 *   - EditPermissions (edit)
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";
import { Routes } from "../routes";
import type { CareNetworkStackParamList } from "../types";
import {
  CareNetworkHomeScreen,
  ConnectionCodeScreen,
  ConnectionConfirmationScreen,
  ConnectionDetailScreen,
  ConnectionPermissionsScreen,
  EditConnectionPermissionsScreen,
  EnterConnectionCodeScreen,
  ScanConnectionQRScreen,
  CareTasksScreen,
  CareTaskCreateScreen,
  CareTaskDetailScreen,
  ConnectionActivityScreen,
  CareReportScreen,
  CareNotificationSettingsScreen,
  CareHandoversScreen,
  CareCalendarScreen,
} from "@/src/features/connection/screens";

const Stack = createNativeStackNavigator<CareNetworkStackParamList>();

export function CareNetworkStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator
      initialRouteName={Routes.CareNetwork.Home}
      screenOptions={nativeStackScreenOptions}
    >
      <Stack.Screen
        name={Routes.CareNetwork.Home}
        component={CareNetworkHomeScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Permissions}
        component={ConnectionPermissionsScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Code}
        component={ConnectionCodeScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.EnterCode}
        component={EnterConnectionCodeScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.ScanQR}
        component={ScanConnectionQRScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Confirmation}
        component={ConnectionConfirmationScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Tasks}
        component={CareTasksScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.TaskCreate}
        component={CareTaskCreateScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.TaskDetail}
        component={CareTaskDetailScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Activity}
        component={ConnectionActivityScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Report}
        component={CareReportScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.NotificationSettings}
        component={CareNotificationSettingsScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Handovers}
        component={CareHandoversScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Calendar}
        component={CareCalendarScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Detail}
        component={ConnectionDetailScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.EditPermissions}
        component={EditConnectionPermissionsScreen}
      />
    </Stack.Navigator>
  );
}
