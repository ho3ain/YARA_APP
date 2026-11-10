import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import { Routes } from "../routes";
import type { HealthHubsStackParamList } from "../types";
import { DoctorHubScreen } from "@/src/features/health-hubs/screens/DoctorHubScreen";
import { PharmacyHubScreen } from "@/src/features/health-hubs/screens/PharmacyHubScreen";
import { StoreScreen } from "@/src/features/health-hubs/screens/StoreScreen";
import { MedicationInfoScreen } from "@/src/features/health-hubs/screens/MedicationInfoScreen";
import { PharmacyDirectoryScreen } from "@/src/features/health-hubs/screens/PharmacyDirectoryScreen";
import { SpecialtiesScreen } from "@/src/features/health-hubs/screens/SpecialtiesScreen";
import { DealsScreen } from "@/src/features/health-hubs/screens/DealsScreen";
const Stack = createNativeStackNavigator<HealthHubsStackParamList>();
export function HealthHubsStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={useNativeStackScreenOptions()}
      initialRouteName={Routes.HealthHubs.Doctor}
    >
      <Stack.Screen
        name={Routes.HealthHubs.Doctor}
        component={DoctorHubScreen}
      />
      <Stack.Screen
        name={Routes.HealthHubs.Pharmacy}
        component={PharmacyHubScreen}
      />
      <Stack.Screen name={Routes.HealthHubs.Store} component={StoreScreen} />
      <Stack.Screen
        name={Routes.HealthHubs.MedicationInfo}
        component={MedicationInfoScreen}
      />
      <Stack.Screen
        name={Routes.HealthHubs.Pharmacies}
        component={PharmacyDirectoryScreen}
      />
      <Stack.Screen
        name={Routes.HealthHubs.Specialties}
        component={SpecialtiesScreen}
      />
      <Stack.Screen name={Routes.HealthHubs.Deals} component={DealsScreen} />
    </Stack.Navigator>
  );
}
