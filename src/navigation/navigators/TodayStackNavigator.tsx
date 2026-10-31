// src/navigation/navigators/TodayStackNavigator.tsx
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";
import { Routes } from "../routes";
import type { TodayStackParamList } from "../types";

import { TodayScreen } from "@/src/features/today/screens/TodayScreen";
import { CalendarPerformanceScreen } from "@/src/features/today/screens/CalendarPerformanceScreen";
import { ReminderOccurrenceDetailScreen } from "@/src/features/today/screens/ReminderOccurrenceDetailScreen";
import { MessagesScreen } from "@/src/features/today/screens/MessagesScreen";
import { MeasurementEntryScreen } from "@/src/features/today/screens/MeasurementEntryScreen";
import { ActivityEntryScreen } from "@/src/features/today/screens/ActivityEntryScreen";
import { SymptomEntryScreen } from "@/src/features/today/screens/SymptomEntryScreen";

const Stack = createNativeStackNavigator<TodayStackParamList>();

export function TodayStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator screenOptions={nativeStackScreenOptions}>
      <Stack.Screen name={Routes.Today.Home} component={TodayScreen} />
      <Stack.Screen name={Routes.Today.Calendar} component={CalendarPerformanceScreen} />
      <Stack.Screen name={Routes.Today.ReminderDetail} component={ReminderOccurrenceDetailScreen} />
      <Stack.Screen name={Routes.Today.MeasurementEntry} component={MeasurementEntryScreen} />
      <Stack.Screen name={Routes.Today.ActivityEntry} component={ActivityEntryScreen} />
      <Stack.Screen name={Routes.Today.SymptomEntry} component={SymptomEntryScreen} />
      <Stack.Screen name={Routes.Today.Messages} component={MessagesScreen} />
    </Stack.Navigator>
  );
}
