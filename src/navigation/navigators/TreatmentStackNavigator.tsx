import { Ionicons } from "@expo/vector-icons";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { Pressable, StyleSheet } from "react-native";

import { ReminderDetailsScreen } from "@/src/features/reminder/screens/ReminderDetailsScreen";
import { ReminderPatternScreen } from "@/src/features/reminder/screens/ReminderPatternScreen";
import { ReminderReviewScreen } from "@/src/features/reminder/screens/ReminderReviewScreen";
import { MedicationWizardFrequencyScreen } from "@/src/features/reminder/screens/medication/MedicationWizardFrequencyScreen";
import { MedicationWizardAdvancedScreen } from "@/src/features/reminder/screens/medication/MedicationWizardAdvancedScreen";
import { resolveFontFamily } from "@/src/constants/fonts";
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
import { MedicationConditionScreen } from "@/src/features/treatment/screens/MedicationConditionScreen";
import { TreatmentHomeScreen } from "@/src/features/treatment/screens/TreatmentScreen";
import { SettingsHubScreen } from "@/src/features/settings";

import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "../routes";
import type { TreatmentStackParamList } from "../types";

import { SelectMeasurementScreen } from "@/src/features/treatment/screens/SelectMeasurementScreen";
import { MeasurementConfigurationScreen } from "@/src/features/treatment/screens/MeasurementConfigurationScreen";
import { MeasurementRecipientScreen } from "@/src/features/treatment/screens/MeasurementRecipientScreen";
import { SelectActivityScreen } from "@/src/features/treatment/screens/SelectActivityScreen";
import { ActivityRecipientScreen } from "@/src/features/treatment/screens/ActivityRecipientScreen";
import { SelectSymptomScreen } from "@/src/features/treatment/screens/SelectSymptomScreen";
import { SymptomRecipientScreen } from "@/src/features/treatment/screens/SymptomRecipientScreen";

const Stack = createNativeStackNavigator<TreatmentStackParamList>();

export function TreatmentStackNavigator() {
  const theme = useAppTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShadowVisible: false,
        headerTitleAlign: "center",
        headerStyle: {
          backgroundColor: theme.colors.background.primary,
        },
        headerTitleStyle: {
          color: theme.colors.text.primary,
          // Native-header exception (E5, P0 §33): React Navigation owns this
          // surface, so the style is numeric — but every value is sourced
          // from the H4 typography token (heading.sm 18/28 · 600). The
          // per-weight family resolver keeps the real font here too.
          fontFamily: resolveFontFamily(
            "persian",
            theme.typography.heading.sm.fontWeight,
          ),
          fontSize: theme.typography.heading.sm.fontSize,
          fontWeight: theme.typography.heading.sm.fontWeight,
        },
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
        options={({ navigation }) => ({
          title: "درمان",
          headerLeft: () => (
            <Pressable
              onPress={() => navigation.navigate(Routes.Treatment.Settings)}
              style={styles.headerIconButton}
              hitSlop={12}
            >
              <Ionicons
                name="settings-outline"
                size={22}
                color={theme.colors.text.primary}
              />
            </Pressable>
          ),
        })}
      />

      <Stack.Screen
        name={Routes.Treatment.Settings}
        component={SettingsHubScreen}
        options={{
          title: "تنظیمات درمان",
        }}
      />

      <Stack.Screen
        name={Routes.Treatment.ItemDetail}
        component={MedicationDetailScreen}
        options={{
          title: "جزئیات",
        }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationInformation}
        component={MedicationInformationScreen}
        options={{ title: "اطلاعات دارو" }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationIntakeAdvice}
        component={MedicationIntakeAdviceScreen}
        options={{ title: "توصیهٔ مصرف" }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationInventoryManagement}
        component={MedicationInventoryManagementScreen}
        options={{ title: "موجودی دارو" }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationReminderSettings}
        component={MedicationReminderSettingsScreen}
        options={{ title: "تنظیمات یادآور" }}
      />

      <Stack.Screen
        name={Routes.Treatment.SelectMedication}
        component={SelectMedicationScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Treatment.SelectMeasurement"
        component={SelectMeasurementScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Treatment.MeasurementConfiguration"
        component={MeasurementConfigurationScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Treatment.MeasurementRecipient"
        component={MeasurementRecipientScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Treatment.SelectActivity"
        component={SelectActivityScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Treatment.ActivityRecipient"
        component={ActivityRecipientScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Treatment.SelectSymptom"
        component={SelectSymptomScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Treatment.SymptomRecipient"
        component={SymptomRecipientScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationRecipient}
        component={MedicationRecipientScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Treatment.AddCareRecipient}
        component={AddCareRecipientScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Treatment.SelectMedicationUnit}
        component={SelectMedicationUnitScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationCondition}
        component={MedicationConditionScreen}
        options={{ headerShown: false }}
      />

      {/* ========================= */}
      {/* REMINDER FLOW (NEW CORE) */}
      {/* ========================= */}

      <Stack.Screen
        name={Routes.Reminder.Pattern}
        component={ReminderPatternScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Reminder.Details}
        component={ReminderDetailsScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Reminder.Review}
        component={ReminderReviewScreen}
        options={{ headerShown: false }}
      />

      {/* ========================= */}
      {/* MEDICATION WIZARD (7 steps) */}
      {/* ========================= */}

      <Stack.Screen
        name={Routes.Reminder.Frequency}
        component={MedicationWizardFrequencyScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Reminder.Advanced}
        component={MedicationWizardAdvancedScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Reminder.MedicationDetails}
        component={MedicationWizardDetailsScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Reminder.Inventory}
        component={MedicationWizardInventoryScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Reminder.MedicationReview}
        component={MedicationWizardReviewScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  headerIconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
