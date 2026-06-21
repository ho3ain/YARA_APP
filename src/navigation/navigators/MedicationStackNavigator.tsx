import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import { Routes } from "../routes";
import type { MedicationStackParamList } from "../types";

const Stack = createNativeStackNavigator<MedicationStackParamList>();

export function MedicationStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name={Routes.Medications.List} component={() => null} />

      <Stack.Screen name={Routes.Medications.Detail} component={() => null} />

      <Stack.Screen name={Routes.Medications.Add} component={() => null} />

      <Stack.Screen name={Routes.Medications.Edit} component={() => null} />
    </Stack.Navigator>
  );
}
