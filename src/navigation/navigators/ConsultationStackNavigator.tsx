import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import { Routes } from "../routes";
import type { ConsultationStackParamList } from "../types";
import {
  AppointmentCheckoutScreen,
  AppointmentConfirmationScreen,
  AppointmentPaymentFailedScreen,
  AppointmentDetailScreen,
  AttachmentScreen,
  BookingScreen,
  CallScreen,
  CareMatchingScreen,
  ClinicalRecordScreen,
  ConsultationCaseDetailScreen,
  ConsultationCasesScreen,
  ConsultationChatScreen,
  ConsultationHomeScreen,
  ConsultationPlansScreen,
  ConsultationWalletScreen,
  DataSharingCenterScreen,
  DynamicIntakeSessionScreen,
  FollowUpScreen,
  IntakeWizardScreen,
  NewConsultationScreen,
  ReferralScreen,
  SecureFileViewerScreen,
} from "@/src/features/consultation/screens";
import { AddCareRecipientScreen } from "@/src/features/treatment/screens/AddCareRecipientScreen";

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
      <Stack.Screen
        name={Routes.Treatment.AddCareRecipient as any}
        component={AddCareRecipientScreen}
      />
      <Stack.Screen name={Routes.Consultation.Checkout} component={AppointmentCheckoutScreen} />
      <Stack.Screen
        name={Routes.Consultation.AppointmentConfirmation}
        component={AppointmentConfirmationScreen}
      />
      <Stack.Screen
        name={Routes.Consultation.AppointmentPaymentFailed}
        component={AppointmentPaymentFailedScreen}
      />
      <Stack.Screen
        name={Routes.Consultation.AppointmentDetail}
        component={AppointmentDetailScreen}
      />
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
      <Stack.Screen name={Routes.Consultation.Chat} component={ConsultationChatScreen} />
      <Stack.Screen name={Routes.Consultation.Call} component={CallScreen} />
      <Stack.Screen
        name={Routes.Consultation.ClinicalRecord}
        component={ClinicalRecordScreen}
      />
      <Stack.Screen name={Routes.Consultation.Attachment} component={AttachmentScreen} />
      <Stack.Screen name={Routes.Consultation.FollowUp} component={FollowUpScreen} />
      <Stack.Screen name={Routes.Consultation.Referral} component={ReferralScreen} />
    </Stack.Navigator>
  );
}
