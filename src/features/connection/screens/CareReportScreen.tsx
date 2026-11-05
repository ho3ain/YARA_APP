/**
 * CareReportScreen — the patient's own shareable care summary (spec §5
 * page 7). Built only from real endpoints (care tasks for this patient):
 * counts by status and the most recent completions. Sharing uses the OS
 * share sheet with plain text the patient can read before sending — no
 * server-side report is claimed and no PDF is promised.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo } from "react";
import { ScrollView, Share, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useCareTasks } from "../hooks/useCareTasks";
import { CARE_TASK_STATUS_LABELS } from "../components/CareTaskRow";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Report">;

export function CareReportScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const selfPatient = useAccountStore((s) => s.selfPatient);
  const patientId = selfPatient?.patient_id;

  const tasks = useCareTasks({ patient_id: patientId, limit: 100 }, !!patientId);

  const summary = useMemo(() => {
    const items = tasks.data?.items ?? [];
    const byStatus = new Map<string, number>();
    for (const t of items) byStatus.set(t.status, (byStatus.get(t.status) ?? 0) + 1);
    const recentDone = items
      .filter((t) => t.status === "completed")
      .slice(0, 5);
    return { total: items.length, byStatus, recentDone };
  }, [tasks.data]);

  const share = async () => {
    const lines = [
      "گزارش مراقبت یارا",
      `تعداد وظایف: ${summary.total}`,
      ...[...summary.byStatus.entries()].map(
        ([k, v]) => `${CARE_TASK_STATUS_LABELS[k as keyof typeof CARE_TASK_STATUS_LABELS] ?? k}: ${v}`,
      ),
    ];
    await Share.share({ message: lines.join("\n") });
  };

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="گزارش مراقبت" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <AppText variant="bodySm" color="secondary" style={styles.intro}>
          خلاصه‌ای از وظایف مراقبتی این دوره. پیش از اشتراک‌گذاری، متن کامل را
          می‌بینید و فقط اگر خواستید ارسال می‌کنید.
        </AppText>
        {!patientId || tasks.isError ? (
          <ErrorState message="ساخت گزارش انجام نشد." onRetry={() => void tasks.refetch()} />
        ) : tasks.isPending ? (
          <LoadingState message="در حال ساخت گزارش…" />
        ) : summary.total === 0 ? (
          <EmptyState title="هنوز داده‌ای برای گزارش نیست" message="وقتی وظیفه‌ای ساخته و انجام شود، خلاصه‌اش اینجا می‌آید." />
        ) : (
          <>
            <View style={styles.statsBox}>
              <AppText variant="headingMd" weight="bold">
                {summary.total} وظیفه
              </AppText>
              {[...summary.byStatus.entries()].map(([k, v]) => (
                <AppText key={k} variant="bodyMd" color="secondary">
                  {CARE_TASK_STATUS_LABELS[k as keyof typeof CARE_TASK_STATUS_LABELS] ?? k}: {v}
                </AppText>
              ))}
            </View>
            {summary.recentDone.length > 0 ? (
              <View>
                <AppText variant="bodyMd" weight="medium" style={styles.sectionTitle}>
                  آخرین انجام‌شده‌ها
                </AppText>
                {summary.recentDone.map((t) => (
                  <AppText key={t.id} variant="bodySm" color="secondary">
                    • {t.title}
                  </AppText>
                ))}
              </View>
            ) : null}
            <Button title="اشتراک‌گذاری گزارش" onPress={() => void share()} />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[12] },
    intro: { lineHeight: 22 },
    statsBox: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[16],
      gap: theme.spacing[4],
    },
    sectionTitle: { marginBottom: theme.spacing[4] },
  });
}
