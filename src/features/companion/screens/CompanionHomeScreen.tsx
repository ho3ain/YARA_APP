/**
 * CompanionHomeScreen — the companion's home for ONE supported patient
 * (spec §5 page 10). Shows today's shared tasks and deep-links into the
 * existing recipient flows (medication/measurement/activity/symptom), which
 * read the active person set when entering companion mode. Every entry is
 * permission-gated twice: hidden here without the grant (UX), and
 * re-authorized by the server on every call (truth).
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { CompanionStackParamList } from "@/src/navigation/types";
import { useCareContextStore } from "@/src/features/connection/state/careContextStore";
import { useCareTasks } from "@/src/features/connection/hooks/useCareTasks";
import {
  CompanionContextBanner,
  PermissionDeniedState,
} from "@/src/features/connection/components/CareContextComponents";
import { CareTaskRow } from "@/src/features/connection/components/CareTaskRow";
import { useAccountStore } from "@/src/app/state/accountStore";
import type { ConnectionPermission } from "@/src/features/connection/types/connection.types";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CompanionStackParamList, "Companion.Home">;

function openTreatment(screen: string) {
  // Recipient-aware flows live in the Treatment tab; the active person
  // (set on entering companion mode) is what they act on.
  navigationRef.navigate(Routes.Root.Main, {
    screen: Routes.Tabs.Treatment,
    params: { screen },
  } as never);
}

export function CompanionHomeScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const context = useCareContextStore((s) => s.context);
  const hasPermission = useCareContextStore((s) => s.hasPermission);
  const myUserId = useAccountStore((s) => s.accountInfo?.userId);

  const patientId = context.mode === "companion" ? context.patientId : undefined;
  const tasks = useCareTasks({ patient_id: patientId, limit: 20 }, !!patientId);
  const openTasks = (tasks.data?.items ?? []).filter(
    (t) => t.status === "pending" || t.status === "in_progress",
  );

  if (context.mode !== "companion") {
    return (
      <Screen>
        <MedicationSelectionHeader title="فضای همراه" onBack={() => navigation.goBack()} />
        <PermissionDeniedState />
      </Screen>
    );
  }

  const entries: { label: string; perm: ConnectionPermission; screen: string }[] = [
    { label: "داروهای بیمار", perm: "VIEW_MEDICATIONS", screen: Routes.Treatment.Home },
    { label: "ثبت اندازه‌گیری", perm: "LOG_MEASUREMENTS", screen: Routes.Treatment.SelectMeasurement },
    { label: "ثبت فعالیت", perm: "LOG_ACTIVITIES", screen: Routes.Treatment.SelectActivity },
    { label: "ثبت علائم و حال‌وهوا", perm: "LOG_SYMPTOMS", screen: Routes.Treatment.SelectSymptom },
  ];

  return (
    <Screen>
      <MedicationSelectionHeader title="فضای همراه" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <CompanionContextBanner />

        <AppText variant="headingSm" weight="bold">
          وظایف باز این بیمار
        </AppText>
        {tasks.isPending ? (
          <LoadingState message="در حال بارگذاری وظایف…" />
        ) : openTasks.length === 0 ? (
          <AppText variant="bodySm" color="secondary">
            وظیفهٔ بازی وجود ندارد.
          </AppText>
        ) : (
          openTasks.slice(0, 5).map((t) => (
            <CareTaskRow
              key={t.id}
              task={t}
              viewerUserId={myUserId}
              onPress={() => navigation.navigate(Routes.Companion.Tasks)}
            />
          ))
        )}
        <Pressable style={styles.linkRow} onPress={() => navigation.navigate(Routes.Companion.Tasks)}>
          <AppText variant="bodyMd">همهٔ وظایف مراقبتی</AppText>
        </Pressable>

        <AppText variant="headingSm" weight="bold" style={styles.section}>
          ثبت و مشاهده برای این بیمار
        </AppText>
        {entries
          .filter((e) => hasPermission(e.perm))
          .map((e) => (
            <Pressable key={e.label} style={styles.linkRow} onPress={() => openTreatment(e.screen)}>
              <AppText variant="bodyMd">{e.label}</AppText>
            </Pressable>
          ))}

        <Pressable style={styles.linkRow} onPress={() => navigation.navigate(Routes.Companion.Calendar)}>
          <AppText variant="bodyMd">تقویم مشترک مراقبت</AppText>
        </Pressable>

        <Pressable style={styles.linkRow} onPress={() => navigation.navigate(Routes.Companion.Handovers)}>
          <AppText variant="bodyMd">انتقال مسئولیت مراقبت</AppText>
        </Pressable>

        <Pressable style={styles.linkRow} onPress={() => navigation.navigate(Routes.Companion.Report)}>
          <AppText variant="bodyMd">گزارش پیشرفت بیمار</AppText>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[8] },
    section: { marginTop: theme.spacing[16] },
    linkRow: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
    },
  });
}
