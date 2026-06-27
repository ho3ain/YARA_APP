import { Ionicons } from "@expo/vector-icons";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { Pressable, StyleSheet } from "react-native";

import { AddCareRecipientScreen } from "@/src/features/treatment/screens/AddCareRecipientScreen";
import MedicationReminderAdvancedOptionsScreen from "@/src/features/treatment/screens/MedicationReminderAdvancedOptionsScreen";
import MedicationReminderDetailsScreen from "@/src/features/treatment/screens/MedicationReminderDetailsScreen";
import MedicationReminderFrequencyScreen from "@/src/features/treatment/screens/MedicationReminderFrequencyScreen";
import MedicationReminderReviewScreen from "@/src/features/treatment/screens/MedicationReminderReviewScreen";
import { SelectMedicationUnitScreen } from "@/src/features/treatment/screens/SelectMedicationUnitScreen";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { MedicationDetailScreen } from "../../features/treatment/screens/MedicationDetailScreen";
import { MedicationRecipientScreen } from "../../features/treatment/screens/MedicationRecipientScreen";
import { SelectMedicationScreen } from "../../features/treatment/screens/SelectMedicationScreen";
import { TreatmentHomeScreen } from "../../features/treatment/screens/TreatmentScreen";
import { TreatmentSettingsScreen } from "../../features/treatment/screens/TreatmentSettingsScreen";
import { Routes } from "../routes";
import type { TreatmentStackParamList } from "../types";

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
          fontFamily: theme.typography.fontFamily.persian,
          fontSize: 17,
          fontWeight: "700",
        },
        contentStyle: {
          backgroundColor: theme.colors.background.primary,
        },
      }}
    >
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
        component={TreatmentSettingsScreen}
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
        name={Routes.Treatment.SelectMedication}
        component={SelectMedicationScreen}
        options={{
          headerShown: false,
        }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationRecipient}
        component={MedicationRecipientScreen}
        options={{
          headerShown: false,
        }}
      />

      <Stack.Screen
        name={Routes.Treatment.AddCareRecipient}
        component={AddCareRecipientScreen}
        options={{
          headerShown: false,
        }}
      />

      <Stack.Screen
        name={Routes.Treatment.SelectMedicationUnit}
        component={SelectMedicationUnitScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationReminderFrequency}
        component={MedicationReminderFrequencyScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationReminderDetails}
        component={MedicationReminderDetailsScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationReminderAdvancedOptions}
        component={MedicationReminderAdvancedOptionsScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name={Routes.Treatment.MedicationReminderReview}
        component={MedicationReminderReviewScreen}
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
