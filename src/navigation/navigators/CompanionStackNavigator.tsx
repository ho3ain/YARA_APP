/**
 * CompanionStackNavigator — Care Circle companion flow (spec §3).
 *
 * Mounted as `Root.Companion` only in the main phase, exactly like
 * `Root.CareNetwork`: a full-screen flow, never a fifth bottom tab. People →
 * Home → Tasks / Report. Companion mode itself lives in the care-context
 * store; this stack only renders it.
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";
import { Routes } from "../routes";
import type { CompanionStackParamList } from "../types";
import {
  CompanionHomeScreen,
  CompanionReportScreen,
  CompanionTasksScreen,
  SupportedPeopleScreen,
  CompanionHandoversScreen,
  CompanionCalendarScreen,
} from "@/src/features/companion/screens";

const Stack = createNativeStackNavigator<CompanionStackParamList>();

export function CompanionStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator
      initialRouteName={Routes.Companion.People}
      screenOptions={nativeStackScreenOptions}
    >
      <Stack.Screen name={Routes.Companion.People} component={SupportedPeopleScreen} />
      <Stack.Screen name={Routes.Companion.Home} component={CompanionHomeScreen} />
      <Stack.Screen name={Routes.Companion.Tasks} component={CompanionTasksScreen} />
      <Stack.Screen name={Routes.Companion.Report} component={CompanionReportScreen} />
      <Stack.Screen name={Routes.Companion.Handovers} component={CompanionHandoversScreen} />
      <Stack.Screen name={Routes.Companion.Calendar} component={CompanionCalendarScreen} />
    </Stack.Navigator>
  );
}
