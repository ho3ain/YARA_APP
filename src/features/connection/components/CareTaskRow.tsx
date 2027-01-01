/**
 * CareTaskRow — one shared care task in a list.
 *
 * Title on the right with a task icon on the left; below, a space-between
 * row: a semantic status chip (labelled, never colour-only) on one side and
 * the Jalali date — plus an explicit "needs your action" chip when the task
 * is waiting on the viewer — on the other. Provenance stays visible: who
 * created the task is never hidden.
 */

import React from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { CareTask } from "@/src/lib/api/endpoints/careTasks";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { AccessProvenanceBadge } from "./CareContextComponents";


export const CARE_TASK_STATUS_LABELS: Record<CareTask["status"], string> = {
  pending: "در انتظار",
  in_progress: "در حال انجام",
  completed: "انجام‌شده",
  cancelled: "لغوشده",
  expired: "گذشته",
};

export function isOverdue(task: CareTask): boolean {
  return (
    !!task.due_at &&
    task.status !== "completed" &&
    task.status !== "cancelled" &&
    new Date(task.due_at).getTime() < Date.now()
  );
}

export function CareTaskRow({
  task,
  viewerUserId,
  onPress,
  style,
}: {
  task: CareTask;
  viewerUserId?: string;
  onPress: () => void;
  /** T-10 (FEAT-002): host-page chrome (e.g. Today's medication-card look). */
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const overdue = isOverdue(task);
  const byCompanion = !!viewerUserId && task.created_by_user_id !== viewerUserId;
  const needsPatientConfirm =
    task.patient_confirmation_required && task.patient_confirmation_status === "requested";

  const status = overdue
    ? { label: "گذشته از موعد", bg: theme.colors.status.errorSoft, fg: theme.colors.status.error }
    : task.status === "completed"
      ? { label: CARE_TASK_STATUS_LABELS.completed, bg: theme.colors.status.successSoft, fg: theme.colors.status.success }
      : task.status === "in_progress"
        ? { label: CARE_TASK_STATUS_LABELS.in_progress, bg: theme.colors.status.infoSoft, fg: theme.colors.status.infoText }
        : task.status === "cancelled"
          ? { label: CARE_TASK_STATUS_LABELS.cancelled, bg: theme.colors.status.errorSoft, fg: theme.colors.status.error }
          : { label: CARE_TASK_STATUS_LABELS[task.status], bg: theme.colors.status.warningSoft, fg: theme.colors.status.warning };

  const jalaliDate = task.due_at ? formatJalaliDayFa(task.due_at) : null;

  return (
    <Pressable
      style={({ pressed }) => [styles.row, style, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`وظیفه: ${task.title}، وضعیت: ${status.label}`}
    >
      <View style={styles.topRow}>
        <AppText variant="bodyMd" weight="semibold" style={styles.title} numberOfLines={2}>
          {task.title}
        </AppText>
        <View style={styles.iconBox}>
          <AppIcon name="ClipboardList" size={20} color={theme.colors.action.primaryDark} />
        </View>
      </View>
      <View style={styles.metaRow}>
        <View style={[styles.chip, { backgroundColor: status.bg }]}>
          <AppText variant="captionSm" weight="bold" style={{ color: status.fg }}>
            {status.label}
          </AppText>
        </View>
        <View style={styles.metaEnd}>
          {needsPatientConfirm ? (
            <View style={[styles.chip, { backgroundColor: theme.colors.status.warningSoft }]}>
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.status.warning }}>
                نیازمند تأیید بیمار
              </AppText>
            </View>
          ) : null}
          {jalaliDate ? (
            <AppText variant="captionSm" color="secondary">
              {jalaliDate}
            </AppText>
          ) : null}
        </View>
      </View>
      <AccessProvenanceBadge byCompanion={byCompanion} />
    </Pressable>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: {
      direction: "rtl",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing[12],
      marginBottom: theme.spacing[8],
      gap: theme.spacing.sm,
    },
    pressed: { backgroundColor: theme.colors.action.primaryFaint },
    topRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: theme.spacing.sm,
    },
    title: { flex: 1, textAlign: "right" },
    iconBox: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    metaRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    metaEnd: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
    chip: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.full,
    },
  });
}
