// src/navigation/navigators/TodayStackNavigator.tsx
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { Routes } from "../routes";

import { TodayScreen } from "@/src/features/today/screens/TodayScreen";
import { CalendarPerformanceScreen } from "@/src/features/today/screens/CalendarPerformanceScreen";
import { ReminderOccurrenceDetailScreen } from "@/src/features/today/screens/ReminderOccurrenceDetailScreen";
import { MessagesScreen } from "@/src/features/today/screens/MessagesScreen";

const Stack = createNativeStackNavigator<any>();

export function TodayStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={Routes.Today.Home} component={TodayScreen} />
      <Stack.Screen name="Today.Calendar" component={CalendarPerformanceScreen} />
      <Stack.Screen name="Today.ReminderDetail" component={ReminderOccurrenceDetailScreen} />
      <Stack.Screen name="Today.Messages" component={MessagesScreen} />
    </Stack.Navigator>
  );
}
