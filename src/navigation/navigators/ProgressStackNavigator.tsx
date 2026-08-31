// src/navigation/navigators/ProgressStackNavigator.tsx
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { Routes } from "../routes";
import type { ProgressStackParamList } from "../types";

import { ProgressCustomizeScreen } from "@/src/features/progress/screens/ProgressCustomizeScreen";
import { ProgressExportPdfScreen } from "@/src/features/progress/screens/ProgressExportPdfScreen";
import { ProgressGrantedViewScreen } from "@/src/features/progress/screens/ProgressGrantedViewScreen";
import { ProgressOnlineViewScreen } from "@/src/features/progress/screens/ProgressOnlineViewScreen";
import { ProgressScreen } from "@/src/features/progress/screens/ProgressScreen";

/**
 * Progress stack.
 *
 * `Home` is the tab root; the three dedicated flows (customize / export /
 * online view) and the read-only granted view are pushed on top of it. Each of
 * them hides the bottom tab bar itself (`useHideTabBar`), which is how the
 * treatment detail screen already behaves — so the flow pages are full-screen
 * while the tab bar stays on the dashboard.
 */
const Stack = createNativeStackNavigator<ProgressStackParamList>();

export function ProgressStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={Routes.Progress.Home} component={ProgressScreen} />
      <Stack.Screen name={Routes.Progress.Customize} component={ProgressCustomizeScreen} />
      <Stack.Screen name={Routes.Progress.ExportPdf} component={ProgressExportPdfScreen} />
      <Stack.Screen name={Routes.Progress.OnlineView} component={ProgressOnlineViewScreen} />
      <Stack.Screen name={Routes.Progress.GrantedView} component={ProgressGrantedViewScreen} />
    </Stack.Navigator>
  );
}
