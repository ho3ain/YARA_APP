/**
 * CompanionCalendarScreen — the supported patient's shared calendar
 * (occurrences the relationship may see + shared tasks), under the banner.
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
import { CareCalendarPanel } from "@/src/features/connection/components/CareCalendarPanel";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CompanionStackParamList, "Companion.Calendar">;

export function CompanionCalendarScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const context = useCareContextStore((s) => s.context);

  return (
    <Screen>
      <MedicationSelectionHeader title="تقویم مشترک" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <CompanionContextBanner />
        {context.mode === "companion" ? (
          <CareCalendarPanel patientId={context.patientId} />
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
