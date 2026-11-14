import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import { Routes } from "../routes";
import type { ConsultationStackParamList } from "../types";
import {
  BookingScreen,
  CareMatchingScreen,
  ConsultationCaseDetailScreen,
  ConsultationCasesScreen,
  ConsultationHomeScreen,
  ConsultationPlansScreen,
  ConsultationWalletScreen,
  DataSharingCenterScreen,
  DynamicIntakeSessionScreen,
  IntakeWizardScreen,
  NewConsultationScreen,
  SecureFileViewerScreen,
} from "@/src/features/consultation/screens";

const Stack = createNativeStackNavigator<ConsultationStackParamList>();

/**
 * The ONE consultation stack. It is a full-screen root flow opened from the
 * Support tab gateway (never a fifth bottom tab), so returning lands back on
 * the Support tab — exactly like Progress / CareNetwork / Content.
 */
export function ConsultationStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator
      screenOptions={nativeStackScreenOptions}
      initialRouteName={Routes.Consultation.Home}
    >
      <Stack.Screen name={Routes.Consultation.Home} component={ConsultationHomeScreen} />
      <Stack.Screen name={Routes.Consultation.NewCase} component={NewConsultationScreen} />
      <Stack.Screen name={Routes.Consultation.IntakeWizard} component={IntakeWizardScreen} />
      <Stack.Screen name={Routes.Consultation.IntakeSession} component={DynamicIntakeSessionScreen} />
      <Stack.Screen name={Routes.Consultation.CareMatching} component={CareMatchingScreen} />
      <Stack.Screen name={Routes.Consultation.Booking} component={BookingScreen} />
      <Stack.Screen name={Routes.Consultation.DataSharingCenter} component={DataSharingCenterScreen} />
      <Stack.Screen name={Routes.Consultation.Cases} component={ConsultationCasesScreen} />
      <Stack.Screen
        name={Routes.Consultation.CaseDetail}
        component={ConsultationCaseDetailScreen}
      />
      <Stack.Screen
        name={Routes.Consultation.SecureViewer}
        component={SecureFileViewerScreen}
      />
      <Stack.Screen name={Routes.Consultation.Wallet} component={ConsultationWalletScreen} />
      <Stack.Screen name={Routes.Consultation.Plans} component={ConsultationPlansScreen} />
    </Stack.Navigator>
  );
}
