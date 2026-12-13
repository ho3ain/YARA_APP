/**
 * CareCalendarScreen — Patient's shared care calendar:
 * Reminders plus shared care tasks with companions and caregivers.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { CareCalendarPanel } from "../components/CareCalendarPanel";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Calendar">;

export function CareCalendarScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const patientId = useAccountStore((s) => s.selfPatient?.patient_id);

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader
        title="تقویم مشترک مراقبت"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {patientId ? (
          <CareCalendarPanel patientId={patientId} />
        ) : (
          <EmptyState title="پروفایل بیمار یافت نشد" message="ابتدا پروفایل سلامت خود را کامل کنید." />
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: {
      padding: theme.spacing[16],
    },
  });
}
