/**
 * CareTaskRow — one shared care task in a list (spec §5 pages 6/15).
 * Status is always a labelled badge (never colour-only), overdue is spelled
 * out, and provenance shows when someone other than the viewer created it.
 */

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { CareTask } from "@/src/lib/api/endpoints/careTasks";
import { AccessProvenanceBadge } from "./CareContextComponents";

type AppTheme = ReturnType<typeof useAppTheme>;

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
}: {
  task: CareTask;
  viewerUserId?: string;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const overdue = isOverdue(task);
  const byCompanion = !!viewerUserId && task.created_by_user_id !== viewerUserId;

  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={styles.main}>
        <AppText variant="bodyMd" weight="medium">
          {task.title}
        </AppText>
        <View style={styles.meta}>
          <View
            style={[
              styles.statusBadge,
              task.status === "completed" && styles.statusDone,
              overdue && styles.statusOverdue,
            ]}
          >
            <AppText
              variant="captionSm"
              color={overdue ? "error" : task.status === "completed" ? "success" : "secondary"}
            >
              {overdue ? "گذشته از موعد" : CARE_TASK_STATUS_LABELS[task.status]}
            </AppText>
          </View>
          {task.due_at ? (
            <AppText variant="captionSm" color="secondary">
              {new Date(task.due_at).toLocaleDateString("fa-IR")}
            </AppText>
          ) : null}
          {task.patient_confirmation_required &&
          task.patient_confirmation_status === "requested" ? (
            <AppText variant="captionSm" color="warning">
              در انتظار تأیید بیمار
            </AppText>
          ) : null}
        </View>
        <AccessProvenanceBadge byCompanion={byCompanion} />
      </View>
    </Pressable>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    row: {
      backgroundColor: theme.colors.background.primary,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
      marginBottom: theme.spacing[8],
    },
    main: { gap: theme.spacing[4] },
    meta: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[8],
      flexWrap: "wrap",
    },
    statusBadge: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.sm,
      paddingHorizontal: theme.spacing[8],
      paddingVertical: theme.spacing[2],
    },
    statusDone: { backgroundColor: theme.colors.background.secondary },
    statusOverdue: { backgroundColor: theme.colors.background.secondary },
  });
}
