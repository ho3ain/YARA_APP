import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import { ReminderDetailsScreen } from "@/src/features/reminder/screens/ReminderDetailsScreen";
import { ReminderPatternScreen } from "@/src/features/reminder/screens/ReminderPatternScreen";
import { ReminderReviewScreen } from "@/src/features/reminder/screens/ReminderReviewScreen";
import { MedicationWizardFrequencyScreen } from "@/src/features/reminder/screens/medication/MedicationWizardFrequencyScreen";
import { MedicationWizardAdvancedScreen } from "@/src/features/reminder/screens/medication/MedicationWizardAdvancedScreen";
import { MedicationWizardDetailsScreen } from "@/src/features/reminder/screens/medication/MedicationWizardDetailsScreen";
import { MedicationWizardInventoryScreen } from "@/src/features/reminder/screens/medication/MedicationWizardInventoryScreen";
import { MedicationWizardReviewScreen } from "@/src/features/reminder/screens/medication/MedicationWizardReviewScreen";

import { AddCareRecipientScreen } from "@/src/features/treatment/screens/AddCareRecipientScreen";
import { MedicationDetailScreen } from "@/src/features/treatment/screens/MedicationDetailScreen";
import { MedicationInformationScreen } from "@/src/features/treatment/screens/medicationManagement/MedicationInformationScreen";
import { MedicationIntakeAdviceScreen } from "@/src/features/treatment/screens/medicationManagement/MedicationIntakeAdviceScreen";
import { MedicationInventoryManagementScreen } from "@/src/features/treatment/screens/medicationManagement/MedicationInventoryManagementScreen";
import { MedicationReminderSettingsScreen } from "@/src/features/treatment/screens/medicationManagement/MedicationReminderSettingsScreen";
import { MedicationRecipientScreen } from "@/src/features/treatment/screens/MedicationRecipientScreen";
import { SelectMedicationScreen } from "@/src/features/treatment/screens/SelectMedicationScreen";
import { SelectMedicationUnitScreen } from "@/src/features/treatment/screens/SelectMedicationUnitScreen";
import { MedicationConditionSearchScreen } from "@/src/features/treatment/screens/MedicationConditionSearchScreen";
import { MedicationConditionScreen } from "@/src/features/treatment/screens/MedicationConditionScreen";
import { TreatmentHomeScreen } from "@/src/features/treatment/screens/TreatmentScreen";
import {
  AppearanceScreen,
  ConsentSettingsScreen,
  DataExportScreen,
  HealthConnectScreen,
  NotificationSettingsScreen,
  PreferencesScreen,
  SecuritySettingsScreen,
  SettingsHubScreen,
} from "@/src/features/settings";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "../routes";
import { useNativeStackScreenOptions } from "../useNativeStackScreenOptions";
import type { TreatmentStackParamList } from "../types";

import { SelectMeasurementScreen } from "@/src/features/treatment/screens/SelectMeasurementScreen";
import { MeasurementConfigurationScreen } from "@/src/features/treatment/screens/MeasurementConfigurationScreen";
import { MeasurementRecipientScreen } from "@/src/features/treatment/screens/MeasurementRecipientScreen";
import { MeasurementDetailScreen } from "@/src/features/treatment/screens/MeasurementDetailScreen";
import { SelectActivityScreen } from "@/src/features/treatment/screens/SelectActivityScreen";
import { ActivityRecipientScreen } from "@/src/features/treatment/screens/ActivityRecipientScreen";
import { ActivityDetailScreen } from "@/src/features/treatment/screens/ActivityDetailScreen";
import { SymptomDetailScreen } from "@/src/features/treatment/screens/SymptomDetailScreen";
import { SelectSymptomScreen } from "@/src/features/treatment/screens/SelectSymptomScreen";
import { SymptomRecipientScreen } from "@/src/features/treatment/screens/SymptomRecipientScreen";
import { SymptomEntryScreen } from "@/src/features/today/screens/SymptomEntryScreen";

import {
  ConnectionPermissionsScreen,
  ConnectionCodeScreen,
  EnterConnectionCodeScreen,
  ScanConnectionQRScreen,
  ConnectionConfirmationScreen,
} from "@/src/features/connection/screens";

const Stack = createNativeStackNavigator<TreatmentStackParamList>();

export function TreatmentStackNavigator() {
  const nativeStackScreenOptions = useNativeStackScreenOptions();
  const theme = useAppTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        ...nativeStackScreenOptions,
        // Treatment previously was the one stack that also rendered a native
        // title/custom native settings button above the screens' canonical
        // in-screen headers. Hiding the native header here makes Treatment
        // follow the same one-header contract as every other stack, while
        // the themed scene background is retained during transitions.
        contentStyle: {
          backgroundColor: theme.colors.background.primary,
        },
      }}
    >
      {/* ========================= */}
      {/* TREATMENT MAIN FLOW */}
      {/* ========================= */}

      <Stack.Screen
        name={Routes.Treatment.Home}
        component={TreatmentHomeScreen}
      />

      <Stack.Screen
        name={Routes.Treatment.Settings}
        component={SettingsHubScreen}
      />
      {/* The same hub is reachable from treatment; its destinations must live
          in this stack too so back navigation returns to the treatment flow. */}
      <Stack.Screen name={Routes.Settings.Appearance} component={AppearanceScreen} />
      <Stack.Screen name={Routes.Settings.Preferences} component={PreferencesScreen} />
      <Stack.Screen name={Routes.Settings.Notifications} component={NotificationSettingsScreen} />
      <Stack.Screen name={Routes.Settings.Security} component={SecuritySettingsScreen} />
      <Stack.Screen name={Routes.Settings.Consents} component={ConsentSettingsScreen} />
      <Stack.Screen name={Routes.Settings.Data} component={DataExportScreen} />
      <Stack.Screen name={Routes.Settings.Health} component={HealthConnectScreen} />

      <Stack.Screen
        name={Routes.Treatment.ItemDetail}
        component={MedicationDetailScreen}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationInformation}
        component={MedicationInformationScreen}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationIntakeAdvice}
        component={MedicationIntakeAdviceScreen}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationInventoryManagement}
        component={MedicationInventoryManagementScreen}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationReminderSettings}
        component={MedicationReminderSettingsScreen}
      />

      <Stack.Screen
        name={Routes.Treatment.SelectMedication}
        component={SelectMedicationScreen}
      />
      <Stack.Screen
        name="Treatment.SelectMeasurement"
        component={SelectMeasurementScreen}
      />
      <Stack.Screen
        name="Treatment.MeasurementConfiguration"
        component={MeasurementConfigurationScreen}
      />
      <Stack.Screen
        name="Treatment.MeasurementRecipient"
        component={MeasurementRecipientScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.MeasurementDetail}
        component={MeasurementDetailScreen}
      />
      <Stack.Screen
        name="Treatment.SelectActivity"
        component={SelectActivityScreen}
      />
      <Stack.Screen
        name="Treatment.ActivityRecipient"
        component={ActivityRecipientScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.ActivityDetail}
        component={ActivityDetailScreen}
      />
      <Stack.Screen
        name="Treatment.SelectSymptom"
        component={SelectSymptomScreen}
      />
      <Stack.Screen
        name="Treatment.SymptomRecipient"
        component={SymptomRecipientScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.SymptomEntry}
        component={SymptomEntryScreen}
      />
      <Stack.Screen
        name={Routes.Treatment.SymptomDetail}
        component={SymptomDetailScreen}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationRecipient}
        component={MedicationRecipientScreen}
      />

      <Stack.Screen
        name={Routes.Treatment.AddCareRecipient}
        component={AddCareRecipientScreen}
      />

      {/* Care Network Connection Flow */}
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
        name={Routes.Treatment.SelectMedicationUnit}
        component={SelectMedicationUnitScreen}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationCondition}
        component={MedicationConditionScreen}
      />

      <Stack.Screen name={Routes.Treatment.MedicationConditionSearch} component={MedicationConditionSearchScreen} />

      {/* ========================= */}
      {/* REMINDER FLOW (NEW CORE) */}
      {/* ========================= */}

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

      {/* ========================= */}
      {/* MEDICATION WIZARD (7 steps) */}
      {/* ========================= */}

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
        name={Routes.Reminder.MedicationReview}
        component={MedicationWizardReviewScreen}
      />
    </Stack.Navigator>
  );
}
