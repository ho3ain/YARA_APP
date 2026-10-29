import { Button } from "@/src/components/ui/Button";
import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import {
  deviceIs24Hour,
  formatClockTime,
  selectRecordedAt,
  toPersianDigits,
} from "@/src/lib/settings/format";
import { useSettingsStore } from "@/src/app/state/settingsStore";

/**
 * Truthful sync-state for one row, derived from the offline queue by the
 * screen — never fabricated (TS-TODAY-STATE-001). `queued` = the action is
 * accepted locally and waits for the network; `failed` = the queue already
 * retried at least once without success.
 */
export type RowSyncState = "queued" | "failed";

interface Props {
  item: ReminderOccurrence;
  onPress: () => void;
  /** Omitted on read-only (past) days — the buttons are simply not rendered. */
  onComplete?: () => void;
  onSkip?: () => void;
  isLoadingAction?: boolean;
  hideActions?: boolean;
  syncState?: RowSyncState;
}

export function ReminderTimelineItem({ item, onPress, onComplete, onSkip, isLoadingAction, hideActions, syncState }: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const clockFormat = useSettingsStore((state) => state.server.clock_format);
  const timePolicy = useSettingsStore((state) => state.server.recorded_time_policy);

  // «مبنای زمان ثبت» (SET-006). A moved or late-recorded dose carries two
  // instants: the plan as it now stands (`override_time`, else `due_at`) and the
  // moment the patient recorded it (`actioned_at`, set by the server). A planned
  // account sees the first, an actual account the second, and the caption says
  // which. `selectRecordedAt` is the single place that decides, so the row, the
  // detail sheet and the offline reminders cannot drift apart.
  const recordTime =
    selectRecordedAt(
      {
        scheduled_at: item.override_time ?? item.due_at,
        taken_at: item.actioned_at ?? undefined,
      },
      timePolicy,
    ) ?? item.due_at;
  const shownTime = recordTime !== (item.override_time ?? item.due_at);

  // The hour the row shows is the *account's* clock format, not the device
  // locale's: a Tehran account opened on a Berlin-configured phone used to read
  // the wrong meridiem for the same dose. `formatClockTime` returns the digits
  // and the marker separately so the existing layout (and its RTL mirroring) is
  // untouched.
  const { time, period } = formatClockTime(recordTime, {
    clockFormat,
    deviceIs24Hour: deviceIs24Hour(),
  });
  const isMeasurement = item.reminder?.entity_type === "measurement_plan";
  const isActivity = item.reminder?.entity_type === "activity_plan";
  const isSymptom = item.reminder?.entity_type === "symptom_plan";
  
  let title = item.reminder?.entity?.custom_name || item.reminder?.entity?.medication?.name || "یادآور";
  
  if (isMeasurement || isActivity || isSymptom) {
    title = item.reminder?.metadata?.title || (isMeasurement ? "ثبت اندازه‌گیری" : isActivity ? "ثبت فعالیت" : "بررسی علائم");
  }

  // Try to parse schedule config for dose, though it's typically in the medication plan or metadata
  const dose = item.override_dose || item.reminder?.schedule_config?.quantity_per_dose || "";

  const localSyncState = item.reminder?.metadata?.sync_state as
    | string
    | undefined;
  const effectiveSyncState: RowSyncState | undefined =
    syncState ??
    (localSyncState === "pending" || localSyncState === "syncing"
      ? "queued"
      : localSyncState === "retryable_failure" ||
          localSyncState === "permanent_failure" ||
          localSyncState === "conflict"
        ? "failed"
        : undefined);

  const isPending = item.status === "DUE" || item.status === "PENDING";
  const isCompleted = item.status === "COMPLETED";
  const isSkipped = item.status === "SKIPPED";
  const isMissed = item.status === "MISSED";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: theme.colors.background.surface,
          borderColor: theme.colors.border.secondary,
          ...theme.shadows.xs,
          opacity: pressed ? theme.motion.pressed.opacity : 1,
        },
      ]}
    >
      <View style={styles.timeLine}>
        <AppText variant="bodyMd" weight="bold" color="primary">{toPersianDigits(time)}{period ? ` ${period}` : ""}</AppText>
        {shownTime ? (
          <AppText variant="captionSm" color="tertiary" align="right">
            زمان ثبت
          </AppText>
        ) : null}
      </View>
      
      <View style={styles.content}>
        <View style={styles.header}>
          <AppText variant="bodyMd" weight="bold" color={isMissed ? "error" : "primary"}>
            {title}
          </AppText>
          {item.note && <AppIcon name="FileText" size={16} color={theme.colors.text.tertiary} />}
        </View>
        
        {!!dose && !isMeasurement && <AppText variant="captionMd" color="secondary">{dose}</AppText>}
        
        <View style={styles.statusRow}>
          {isCompleted && (
            <View style={styles.statusPill}>
              <AppIcon name="CircleCheck" size={theme.icons.sm} color={theme.colors.status.success} />
              <AppText variant="captionMd" color="success">انجام شد</AppText>
            </View>
          )}
          {isSkipped && (
            <View style={styles.statusPill}>
              <AppIcon name="CircleSlash" size={theme.icons.sm} color={theme.colors.text.tertiary} />
              <AppText variant="captionMd" color="tertiary">رد شد</AppText>
            </View>
          )}
          {isMissed && (
            <View style={styles.statusPill}>
              <AppIcon name="TriangleAlert" size={theme.icons.sm} color={theme.colors.status.error} />
              <AppText variant="captionMd" color="error">فراموش شد</AppText>
            </View>
          )}

          {effectiveSyncState === "queued" && (
            <View style={styles.statusPill}>
              <AppIcon name="CloudUpload" size={theme.icons.sm} color={theme.colors.status.info} />
              <AppText variant="captionMd" color="secondary">ثبت شد؛ در انتظار همگام‌سازی</AppText>
            </View>
          )}
          {effectiveSyncState === "failed" && (
            <View style={styles.statusPill}>
              <AppIcon name="CloudOff" size={theme.icons.sm} color={theme.colors.status.warning} />
              <AppText variant="captionMd" color="secondary">همگام‌سازی نشد؛ دوباره تلاش می‌کنیم</AppText>
            </View>
          )}

          {isPending && !hideActions && onComplete && onSkip && (
            <View style={styles.actions}>
              {isLoadingAction ? (
                <Spinner />
              ) : (
                <>
                  <Button title="رد کردن" variant="outline" size="sm" onPress={onSkip} style={styles.actionBtn} />
                  <Button
                    title={isMeasurement ? "ورود مقدار" : isActivity ? "ثبت فعالیت" : isSymptom ? "ثبت حال و علائم" : "مصرف کردم"}
                    variant="primary"
                    size="sm"
                    onPress={onComplete}
                    style={styles.actionBtn}
                  />
                </>
              )}
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row-reverse',
      padding: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      marginBottom: theme.spacing.md,
    },
    timeLine: {
      width: 64,
      alignItems: 'center',
      borderLeftWidth: 2,
      borderLeftColor: theme.colors.border.secondary,
      paddingStart: theme.spacing.md,
      gap: theme.spacing.xxs,
    },
    content: {
      flex: 1,
      paddingEnd: theme.spacing.md,
    },
    header: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: theme.spacing.xs,
    },
    statusRow: {
      marginTop: theme.spacing.md,
      flexDirection: 'row-reverse',
      alignItems: 'center',
    },
    actions: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    actionBtn: {
      minHeight: 36,
    },
    statusPill: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
  });
