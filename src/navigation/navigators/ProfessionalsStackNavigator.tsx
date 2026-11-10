import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import { Routes } from "../routes";
import type { ProfessionalsStackParamList } from "../types";
import { ProfessionalDirectoryScreen } from "@/src/features/professionals/screens/ProfessionalDirectoryScreen";
import { PublicProfessionalScreen } from "@/src/features/professionals/screens/PublicProfessionalScreen";
const Stack = createNativeStackNavigator<ProfessionalsStackParamList>();
export function ProfessionalsStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={useNativeStackScreenOptions()}
      initialRouteName={Routes.Professionals.Directory}
    >
      <Stack.Screen
        name={Routes.Professionals.Directory}
        component={ProfessionalDirectoryScreen}
      />
      <Stack.Screen
        name={Routes.Professionals.Profile}
        component={PublicProfessionalScreen}
      />
    </Stack.Navigator>
  );
}
