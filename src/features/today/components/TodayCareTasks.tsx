/**
 * TodayCareTasks — the day's care tasks on the patient's Today page.
 *
 * Care tasks a companion (or the patient) created are part of the patient's
 * day, so they surface here next to the day's reminder occurrences: open
 * tasks due on the selected date, plus overdue open ones when looking at
 * today. Completed/cancelled tasks never appear. Tapping opens the real
 * task detail in the Care Network stack. CareTask stays distinct from
 * Reminder Occurrence — separate section, separate data, separate actions.
 */

import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { navigationRef, Routes } from "@/src/navigation";
import { useAccountStore } from "@/src/app/state/accountStore";
import { formatLocalDateKey, todayKeyInZone } from "@/src/shared/calendar/localDate";
import { useCareTasks } from "@/src/features/connection/hooks/useCareTasks";
import { CareTaskRow } from "@/src/features/connection/components/CareTaskRow";

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function TodayCareTasks({ selectedDate }: { selectedDate: Date }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const selfPatient = useAccountStore((s) => s.selfPatient);
  const accountInfo = useAccountStore((s) => s.accountInfo);
  const patientId = selfPatient?.patient_id;
  const todayDayKey = todayKeyInZone(selfPatient?.timezone);

  const tasks = useCareTasks({ patient_id: patientId, limit: 50 }, !!patientId);

  const dayTasks = useMemo(() => {
    const items = tasks.data?.items ?? [];
    const selectedKey = formatLocalDateKey(selectedDate);
    const viewingToday = selectedKey === todayDayKey;
    const startOfToday = new Date(`${todayDayKey}T00:00:00`);
    return items.filter((t) => {
      if (t.status === "cancelled" || t.status === "completed") return false;
      if (!t.due_at) return false;
      const due = new Date(t.due_at);
      if (sameLocalDay(due, selectedDate)) return true;
      // Overdue open tasks stay visible on the subject's own today until resolved.
      return viewingToday && due.getTime() < startOfToday.getTime();
    });
  }, [tasks.data, selectedDate, todayDayKey]);

  if (!patientId || dayTasks.length === 0) return null;

  return (
    <View style={styles.section}>
      <AppText variant="labelSm" color="tertiary" align="right" accessibilityRole="header" style={styles.title}>
        وظایف مراقبتی
      </AppText>
      <AppText
        variant="captionSm"
        color="tertiary"
        align="right"
        style={styles.subtitle}
        testID="today-care-tasks-explanation"
      >
        وظایفی که تیم مراقبت برای شما تعیین کرده است؛ جدا از یادآورهای دارو و اندازه‌گیری شماست.
      </AppText>
      {dayTasks.map((task) => (
        <CareTaskRow
          key={task.id}
          // T-10 (FEAT-002): care cards take the Today medication cards'
          // chrome — same radius, border token, padding and elevation — so
          // the section reads as part of the same page (RTL row inside).
          style={styles.careCard}
          task={task}
          viewerUserId={accountInfo?.userId}
          onPress={() =>
            navigationRef.navigate(Routes.Root.CareNetwork, {
              screen: Routes.CareNetwork.TaskDetail,
              params: { taskId: task.id },
            })
          }
        />
      ))}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    section: { marginTop: theme.spacing[24] },
    title: { marginBottom: 2 },
    subtitle: { marginBottom: theme.spacing.sm },
    // Mirrors ReminderTimelineItem's container chrome on this page.
    careCard: {
      borderRadius: theme.radius["2xl"],
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.sm,
      ...theme.shadows.xs,
    },
  });
}
