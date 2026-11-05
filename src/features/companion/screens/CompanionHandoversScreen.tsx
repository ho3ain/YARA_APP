/**
 * CompanionHandoversScreen — handovers for the supported patient (the
 * companion face of the shared panel), always under the context banner.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { CompanionStackParamList } from "@/src/navigation/types";
import { useCareContextStore } from "@/src/features/connection/state/careContextStore";
import {
  CompanionContextBanner,
  PermissionDeniedState,
} from "@/src/features/connection/components/CareContextComponents";
import { CareHandoversPanel } from "@/src/features/connection/components/CareHandoversPanel";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CompanionStackParamList, "Companion.Handovers">;

export function CompanionHandoversScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const context = useCareContextStore((s) => s.context);

  return (
    <Screen>
      <MedicationSelectionHeader title="انتقال مسئولیت" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <CompanionContextBanner />
        {context.mode === "companion" ? (
          <CareHandoversPanel patientId={context.patientId} />
        ) : (
          <PermissionDeniedState />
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
