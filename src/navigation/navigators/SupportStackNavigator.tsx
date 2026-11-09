import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";
import { Routes } from "../routes";
import type { SupportStackParamList } from "../types";

import { SupportScreen } from "@/src/features/support/screens/SupportScreen";
import { SupportCenterScreen } from "@/src/features/support/screens/SupportCenterScreen";
import { TicketsScreen } from "@/src/features/support/screens/TicketsScreen";
import { TicketDetailScreen } from "@/src/features/support/screens/TicketDetailScreen";
import { CreateTicketScreen } from "@/src/features/support/screens/CreateTicketScreen";

const Stack = createNativeStackNavigator<SupportStackParamList>();

export function SupportStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator screenOptions={nativeStackScreenOptions}>
      <Stack.Screen name={Routes.Support.Home} component={SupportScreen} />
      <Stack.Screen
        name={Routes.Support.Center}
        component={SupportCenterScreen}
        options={{ title: "مرکز کمک و ارتباط" }}
      />
      {/* OPS-063 — real create/track ticket surface over /support/tickets. */}
      <Stack.Screen name={Routes.Support.Tickets} component={TicketsScreen} />
      <Stack.Screen
        name={Routes.Support.TicketDetail}
        component={TicketDetailScreen}
      />
      <Stack.Screen
        name={Routes.Support.CreateTicket}
        component={CreateTicketScreen}
      />
    </Stack.Navigator>
  );
}
