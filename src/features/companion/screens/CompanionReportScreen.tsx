/**
 * CompanionReportScreen — the companion's read-only view of the supported
 * patient's progress (spec §5 page 16). Data comes from the Progress
 * aggregate endpoint with the patient's id; the server gates it behind the
 * relationship's VIEW permissions — without them this renders the explained
 * denied state, and nothing is computed or invented client-side.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useQuery } from "@tanstack/react-query";
import { progressApi } from "@/src/lib/api/endpoints";
import { SalamatError } from "@/src/lib/api/errors";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { CompanionStackParamList } from "@/src/navigation/types";
import { useCareContextStore } from "@/src/features/connection/state/careContextStore";
import {
  CompanionContextBanner,
  PermissionDeniedState,
} from "@/src/features/connection/components/CareContextComponents";
import { useCareTasks } from "@/src/features/connection/hooks/useCareTasks";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CompanionStackParamList, "Companion.Report">;

export function CompanionReportScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const context = useCareContextStore((s) => s.context);

  const patientId = context.mode === "companion" ? context.patientId : undefined;

  const aggregate = useQuery({
    queryKey: ["companion", "progress", patientId],
    queryFn: () => progressApi.aggregate({ patient_id: patientId }),
    enabled: !!patientId,
    retry: false,
  });
  const tasks = useCareTasks({ patient_id: patientId, limit: 100 }, !!patientId);

  if (context.mode !== "companion") {
    return (
      <Screen>
        <MedicationSelectionHeader title="گزارش بیمار" onBack={() => navigation.goBack()} />
        <PermissionDeniedState />
      </Screen>
    );
  }

  const denied =
    aggregate.isError &&
    aggregate.error instanceof SalamatError &&
    (aggregate.error.code === "FORBIDDEN" ||
      aggregate.error.code === "PERMISSION_REVOKED" ||
      aggregate.error.code === "SUBJECT_ACCESS_DENIED");

  const completedCount = (tasks.data?.items ?? []).filter(
    (t) => t.status === "completed",
  ).length;
  const openCount = (tasks.data?.items ?? []).filter(
    (t) => t.status === "pending" || t.status === "in_progress",
  ).length;

  return (
    <Screen>
      <MedicationSelectionHeader title="گزارش بیمار" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <CompanionContextBanner />
        {aggregate.isPending ? (
          <LoadingState message="در حال بارگذاری گزارش…" />
        ) : denied ? (
          <PermissionDeniedState permissionLabel="مشاهدهٔ گزارش‌ها" />
        ) : aggregate.isError ? (
          <ErrorState message="بارگذاری گزارش انجام نشد." onRetry={() => void aggregate.refetch()} />
        ) : (
          <>
            <View style={styles.statsBox}>
              <AppText variant="headingSm" weight="bold">
                وظایف مراقبتی
              </AppText>
              <AppText variant="bodyMd" color="secondary">
                انجام‌شده: {completedCount} • باز: {openCount}
              </AppText>
            </View>
            <AppText variant="bodySm" color="secondary" style={styles.body}>
              این گزارش فقط خواندنی است؛ همراه هرگز نمی‌تواند سابقهٔ درمانی
              بیمار را ویرایش یا بازنویسی کند.
            </AppText>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[12] },
    statsBox: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[16],
      gap: theme.spacing[4],
    },
    body: { lineHeight: 22 },
  });
}
