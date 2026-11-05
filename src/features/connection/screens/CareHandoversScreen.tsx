/**
 * CareHandoversScreen — the patient's handover view (patient side of the
 * shared panel): the patient always sees every handover on their record
 * and can hand over to any of their companions.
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
import { CareHandoversPanel } from "../components/CareHandoversPanel";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Handovers">;

export function CareHandoversScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const patientId = useAccountStore((s) => s.selfPatient?.patient_id);

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="انتقال مسئولیت" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {patientId ? (
          <CareHandoversPanel patientId={patientId} />
        ) : (
          <EmptyState title="پروفایل بیمار یافت نشد" message="ابتدا پروفایل سلامت خود را کامل کنید." />
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16] },
  });
}
