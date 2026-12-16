/**
 * CareNetworkStackNavigator — Phase 2 v3.
 *
 * Generic Connection Stack (Caregiver = first use case).
 * Contains:
 *   - Home (list)
 *   - Permissions (Patient creates request)
 *   - Code (Patient shows 6-digit + QR)
 *   - EnterCode (Caregiver enters code)
 *   - ScanQR (Caregiver scans QR)
 *   - Confirmation (identity check + accept/reject)
 *   - Detail (view)
 *   - EditPermissions (edit)
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import React from "react";
import { Routes } from "../routes";
import type { CareNetworkStackParamList } from "../types";
import {
  CareNetworkHomeScreen,
  ConnectionCodeScreen,
  ConnectionConfirmationScreen,
  ConnectionDetailScreen,
  ConnectionPermissionsScreen,
  EditConnectionPermissionsScreen,
  EnterConnectionCodeScreen,
  ScanConnectionQRScreen,
  CareTasksScreen,
  CareTaskDetailScreen,
  ConnectionActivityScreen,
  CareReportScreen,
  CareNotificationSettingsScreen,
  CareHandoversScreen,
  CareCalendarScreen,
  ManageConnectionRequestsScreen,
} from "@/src/features/connection/screens";

import { ReminderDetailsScreen } from "@/src/features/reminder/screens/ReminderDetailsScreen";
import { ReminderPatternScreen } from "@/src/features/reminder/screens/ReminderPatternScreen";
import { ReminderReviewScreen } from "@/src/features/reminder/screens/ReminderReviewScreen";
import { MedicationWizardFrequencyScreen } from "@/src/features/reminder/screens/medication/MedicationWizardFrequencyScreen";
import { MedicationWizardAdvancedScreen } from "@/src/features/reminder/screens/medication/MedicationWizardAdvancedScreen";
import { MedicationWizardDetailsScreen } from "@/src/features/reminder/screens/medication/MedicationWizardDetailsScreen";
import { MedicationWizardInventoryScreen } from "@/src/features/reminder/screens/medication/MedicationWizardInventoryScreen";
import { MedicationWizardReviewScreen } from "@/src/features/reminder/screens/medication/MedicationWizardReviewScreen";

import { AddCareRecipientScreen } from "@/src/features/treatment/screens/AddCareRecipientScreen";
import { MedicationRecipientScreen } from "@/src/features/treatment/screens/MedicationRecipientScreen";
import { SelectMedicationScreen } from "@/src/features/treatment/screens/SelectMedicationScreen";
import { SelectMedicationUnitScreen } from "@/src/features/treatment/screens/SelectMedicationUnitScreen";
import { MedicationConditionSearchScreen } from "@/src/features/treatment/screens/MedicationConditionSearchScreen";
import { MedicationConditionScreen } from "@/src/features/treatment/screens/MedicationConditionScreen";

import { SelectMeasurementScreen } from "@/src/features/treatment/screens/SelectMeasurementScreen";
import { MeasurementConfigurationScreen } from "@/src/features/treatment/screens/MeasurementConfigurationScreen";
import { MeasurementRecipientScreen } from "@/src/features/treatment/screens/MeasurementRecipientScreen";
import { SelectActivityScreen } from "@/src/features/treatment/screens/SelectActivityScreen";
import { ActivityRecipientScreen } from "@/src/features/treatment/screens/ActivityRecipientScreen";
import { SelectSymptomScreen } from "@/src/features/treatment/screens/SelectSymptomScreen";
import { SymptomRecipientScreen } from "@/src/features/treatment/screens/SymptomRecipientScreen";

const Stack = createNativeStackNavigator<CareNetworkStackParamList>();

export function CareNetworkStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  return (
    <Stack.Navigator
      initialRouteName={Routes.CareNetwork.Home}
      screenOptions={nativeStackScreenOptions}
    >
      <Stack.Screen
        name={Routes.CareNetwork.Home}
        component={CareNetworkHomeScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Permissions}
        component={ConnectionPermissionsScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Code}
        component={ConnectionCodeScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.EnterCode}
        component={EnterConnectionCodeScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.ScanQR}
        component={ScanConnectionQRScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Confirmation}
        component={ConnectionConfirmationScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Tasks}
        component={CareTasksScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.TaskDetail}
        component={CareTaskDetailScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Activity}
        component={ConnectionActivityScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Report}
        component={CareReportScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.NotificationSettings}
        component={CareNotificationSettingsScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Handovers}
        component={CareHandoversScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Calendar}
        component={CareCalendarScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.Detail}
        component={ConnectionDetailScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.EditPermissions}
        component={EditConnectionPermissionsScreen}
      />
      <Stack.Screen
        name={Routes.CareNetwork.ManageRequests}
        component={ManageConnectionRequestsScreen}
      />

      {/* Medication Wizard Screens */}
      <Stack.Screen
        name={Routes.Treatment.SelectMedication}
        component={SelectMedicationScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.MedicationRecipient}
        component={MedicationRecipientScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.AddCareRecipient}
        component={AddCareRecipientScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.SelectMedicationUnit}
        component={SelectMedicationUnitScreen}
      />
      <Stack.Screen
        name={Routes.Reminder.Frequency}
        component={MedicationWizardFrequencyScreen}
      />
      <Stack.Screen
        name={Routes.Reminder.Advanced}
        component={MedicationWizardAdvancedScreen}
      />
      <Stack.Screen
        name={Routes.Reminder.MedicationDetails}
        component={MedicationWizardDetailsScreen}
      />
      <Stack.Screen
        name={Routes.Reminder.Inventory}
        component={MedicationWizardInventoryScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.MedicationCondition}
        component={MedicationConditionScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.MedicationConditionSearch}
        component={MedicationConditionSearchScreen}
      />
      <Stack.Screen
        name={Routes.Reminder.MedicationReview}
        component={MedicationWizardReviewScreen}
      />

      {/* Measurement Wizard Screens */}
      <Stack.Screen
        name={Routes.Treatment.SelectMeasurement}
        component={SelectMeasurementScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.MeasurementConfiguration}
        component={MeasurementConfigurationScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.MeasurementRecipient}
        component={MeasurementRecipientScreen}
      />

      {/* Activity Wizard Screens */}
      <Stack.Screen
        name={Routes.Treatment.SelectActivity}
        component={SelectActivityScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.ActivityRecipient}
        component={ActivityRecipientScreen}
      />

      {/* Symptom Wizard Screens */}
      <Stack.Screen
        name={Routes.Treatment.SelectSymptom}
        component={SelectSymptomScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.SymptomRecipient}
        component={SymptomRecipientScreen}
      />

      {/* General Reminder Pattern, Details, Review */}
      <Stack.Screen
        name={Routes.Reminder.Pattern}
        component={ReminderPatternScreen}
      />
      <Stack.Screen
        name={Routes.Reminder.Details}
        component={ReminderDetailsScreen}
      />
      <Stack.Screen
        name={Routes.Reminder.Review}
        component={ReminderReviewScreen}
      />
    </Stack.Navigator>
  );
}
