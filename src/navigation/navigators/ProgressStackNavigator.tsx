// src/navigation/navigators/ProgressStackNavigator.tsx
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";
import { Routes } from "../routes";
import type { ProgressStackParamList } from "../types";

import { ProgressCustomizeScreen } from "@/src/features/progress/screens/ProgressCustomizeScreen";
import { ProgressExportPdfScreen } from "@/src/features/progress/screens/ProgressExportPdfScreen";
import { ProgressGrantedViewScreen } from "@/src/features/progress/screens/ProgressGrantedViewScreen";
import { ProgressOnlineViewScreen } from "@/src/features/progress/screens/ProgressOnlineViewScreen";
import { ProgressScreen } from "@/src/features/progress/screens/ProgressScreen";
import { MedicationProgressDetailScreen } from "@/src/features/progress/screens/MedicationProgressDetailScreen";
import { MeasurementProgressDetailScreen } from "@/src/features/progress/screens/MeasurementProgressDetailScreen";
import { ActivityProgressDetailScreen } from "@/src/features/progress/screens/ActivityProgressDetailScreen";

/**
 * Progress stack — the health dashboard and the flows around it.
 *
 * `Home` is the dashboard root; customize / export / online view and the
 * read-only granted view are pushed on top of it.
 *
 * The stack is mounted as `Root.Progress` (see `RootNavigator`): Progress used
 * to be a bottom tab, and moving it into the root keeps every screen, route name
 * and query in this feature exactly as they were, while the whole flow reads as
 * the full-screen report it is — no tab bar to hide, because there is none above
 * it. It is reached from the Profile hub.
 */
const Stack = createNativeStackNavigator<ProgressStackParamList>();

export function ProgressStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator screenOptions={nativeStackScreenOptions}>
      <Stack.Screen name={Routes.Progress.Home} component={ProgressScreen} />
      <Stack.Screen name={Routes.Progress.MedicationDetail} component={MedicationProgressDetailScreen} />
      <Stack.Screen name={Routes.Progress.MeasurementDetail} component={MeasurementProgressDetailScreen} />
      <Stack.Screen name={Routes.Progress.ActivityDetail} component={ActivityProgressDetailScreen} />
      <Stack.Screen name={Routes.Progress.Customize} component={ProgressCustomizeScreen} />
      <Stack.Screen name={Routes.Progress.ExportPdf} component={ProgressExportPdfScreen} />
      <Stack.Screen name={Routes.Progress.OnlineView} component={ProgressOnlineViewScreen} />
      <Stack.Screen name={Routes.Progress.GrantedView} component={ProgressGrantedViewScreen} />
    </Stack.Navigator>
  );
}
