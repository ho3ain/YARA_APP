import { Routes } from "@/src/navigation";
import { useNavigation } from "@react-navigation/native";
import React from "react";
import { View } from "react-native";
import { ReminderScreenLayout } from "../../../forms/ui/layout/ReminderScreenLayout";
import { MedicationSearchField } from "../components/MedicationSearchField";

export function MedicationTargetSelectionScreen() {
  const navigation = useNavigation();

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      onSubmit={() => navigation.navigate(Routes.Reminder.Pattern as never)}
      submitLabel="ادامه"
    >
      <View>
        <MedicationSearchField />
      </View>
    </ReminderScreenLayout>
  );
}
