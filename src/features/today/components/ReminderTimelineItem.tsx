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
import { useAuthStore } from "@/src/app/state/authStore";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import { parseLocalOccurrenceId } from "@/src/features/reminder/local/localMedicationReminder.types";
import { getLocalMedicationManagement } from "@/src/features/reminder/local/localMedicationManagement";
import { isInjectableMedication } from "../types/injectionSite.types";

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

export function ReminderTimelineItem({
  item,
  onPress,
  onComplete,
  onSkip,
  isLoadingAction,
  hideActions,
  syncState,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const clockFormat = useSettingsStore((state) => state.server.clock_format);
  const timePolicy = useSettingsStore(
    (state) => state.server.recorded_time_policy,
  );

  // Lookup local record if available to check inventory
  const localOccurrence = parseLocalOccurrenceId(item.occurrence_id);
  const ownerUserId = useAuthStore((state) => state.user?.user_id);
  const localRecord = useLocalMedicationReminderStore((state) =>
    ownerUserId && localOccurrence
      ? state.records.find(
          (record) =>
            record.ownerUserId === ownerUserId &&
            record.localId === localOccurrence.localId,
        )
      : undefined,
  );
  const management = localRecord
    ? getLocalMedicationManagement(localRecord)
    : undefined;
  const inventory =
    management?.inventory ??
    item.reminder?.inventory ??
    item.reminder?.management?.inventory;

  const recordTime =
    selectRecordedAt(
      {
        scheduled_at: item.override_time ?? item.due_at,
        taken_at: item.actioned_at ?? undefined,
      },
      timePolicy,
    ) ?? item.due_at;
  const shownTime = recordTime !== (item.override_time ?? item.due_at);

  const { time, period } = formatClockTime(recordTime, {
    clockFormat,
    deviceIs24Hour: deviceIs24Hour(),
  });

  const isMeasurement = item.reminder?.entity_type === "measurement_plan";
  const isActivity = item.reminder?.entity_type === "activity_plan";
  const isSymptom = item.reminder?.entity_type === "symptom_plan";

  let title =
    item.reminder?.entity?.custom_name ||
    item.reminder?.entity?.medication?.name ||
    localRecord?.medicationName ||
    "یادآور";

  if (isMeasurement || isActivity || isSymptom) {
    title =
      item.reminder?.metadata?.title ||
      (isMeasurement
        ? "ثبت اندازه‌گیری"
        : isActivity
          ? "ثبت فعالیت"
          : "بررسی علائم");
  }

  const dose =
    item.override_dose ||
    item.reminder?.schedule_config?.quantity_per_dose ||
    "";

  const isInjectable =
    !isMeasurement &&
    !isActivity &&
    !isSymptom &&
    isInjectableMedication({
      name: title,
      genericName:
        item.reminder?.entity?.medication?.generic_name ||
        localRecord?.genericName,
      dosageForm:
        item.reminder?.entity?.medication?.dosage_form ||
        item.reminder?.metadata?.dosage_form,
      metadata: item.reminder?.metadata,
    });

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

  const isSnoozed =
    item.note?.includes("به تعویق افتاده") &&
    (item.status === "DUE" || item.status === "PENDING");
  const isPending =
    (item.status === "DUE" || item.status === "PENDING") && !isSnoozed;
  const isCompleted = item.status === "COMPLETED";
  const isSkipped = item.status === "SKIPPED";
  const isMissed = item.status === "MISSED";

  const entityIcon = isMeasurement
    ? "Activity"
    : isActivity
      ? "Flame"
      : isSymptom
        ? "Smile"
        : isInjectable
          ? "Syringe"
          : "Pill";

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
        <AppText variant="bodyMd" weight="bold" color="primary">
          {toPersianDigits(time)}
          {period ? ` ${period}` : ""}
        </AppText>
        {shownTime ? (
          <AppText variant="captionSm" color="tertiary" align="right">
            زمان ثبت
          </AppText>
        ) : null}
      </View>

      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.iconCircle}>
              <AppIcon
                name={entityIcon}
                size={18}
                color={theme.colors.action.primary}
              />
            </View>
            <AppText
              variant="bodyMd"
              weight="bold"
              color={isMissed ? "error" : "primary"}
            >
              {title}
            </AppText>
          </View>
          {item.note && !isSnoozed && (
            <AppIcon
              name="FileText"
              size={16}
              color={theme.colors.text.tertiary}
            />
          )}
        </View>

        <View style={styles.metaRow}>
          {!!dose && !isMeasurement && (
            <AppText variant="captionMd" color="secondary">
              {dose}
            </AppText>
          )}

          {inventory && inventory.remainingCount !== undefined && (
            <View style={styles.inventoryBadge}>
              <AppIcon
                name="Package"
                size={12}
                color={
                  inventory.remainingCount <= (inventory.refillThreshold ?? 5)
                    ? theme.colors.status.warning
                    : theme.colors.text.tertiary
                }
              />
              <AppText variant="captionSm" color="tertiary">
                {`موجودی: ${toPersianDigits(inventory.remainingCount)}`}
              </AppText>
            </View>
          )}
        </View>

        <View style={styles.statusRow}>
          {isCompleted && (
            <View style={styles.statusPill}>
              <AppIcon
                name="CircleCheck"
                size={theme.icons.sm}
                color={theme.colors.status.success}
              />
              <AppText variant="captionMd" color="success">
                انجام شد
              </AppText>
            </View>
          )}
          {isSkipped && (
            <View style={styles.statusPill}>
              <AppIcon
                name="CircleSlash"
                size={theme.icons.sm}
                color={theme.colors.text.tertiary}
              />
              <AppText variant="captionMd" color="tertiary">
                رد شد
              </AppText>
            </View>
          )}
          {isMissed && (
            <View style={styles.statusPill}>
              <AppIcon
                name="TriangleAlert"
                size={theme.icons.sm}
                color={theme.colors.status.error}
              />
              <AppText variant="captionMd" color="error">
                فراموش شد
              </AppText>
            </View>
          )}
          {isSnoozed && (
            <View style={styles.statusPill}>
              <AppIcon
                name="Clock"
                size={theme.icons.sm}
                color={theme.colors.status.warning}
              />
              <AppText variant="captionMd" color="warning">
                به تعویق افتاده
              </AppText>
            </View>
          )}

          {effectiveSyncState === "queued" && (
            <View style={styles.statusPill}>
              <AppIcon
                name="CloudUpload"
                size={theme.icons.sm}
                color={theme.colors.status.info}
              />
              <AppText variant="captionMd" color="secondary">
                ثبت شد؛ در انتظار همگام‌سازی
              </AppText>
            </View>
          )}
          {effectiveSyncState === "failed" && (
            <View style={styles.statusPill}>
              <AppIcon
                name="CloudOff"
                size={theme.icons.sm}
                color={theme.colors.status.warning}
              />
              <AppText variant="captionMd" color="secondary">
                همگام‌سازی نشد؛ دوباره تلاش می‌کنیم
              </AppText>
            </View>
          )}

          {(isPending || isSnoozed) && !hideActions && onComplete && onSkip && (
            <View style={styles.actions}>
              {isLoadingAction ? (
                <Spinner />
              ) : (
                <>
                  <Button
                    title="رد کردن"
                    variant="outline"
                    size="sm"
                    onPress={onSkip}
                    style={styles.actionBtn}
                  />
                  <Button
                    title={
                      isMeasurement
                        ? "ورود مقدار"
                        : isActivity
                          ? "ثبت فعالیت"
                          : isSymptom
                            ? "ثبت حال و علائم"
                            : "مصرف کردم"
                    }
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
      flexDirection: "row-reverse",
      padding: theme.spacing.lg,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      marginBottom: theme.spacing.md,
    },
    timeLine: {
      width: 64,
      alignItems: "center",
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
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.xs,
    },
    titleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    iconCircle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.background.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 2,
    },
    inventoryBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.colors.background.primary,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.radius.xs,
    },
    statusRow: {
      marginTop: theme.spacing.md,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    actions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    actionBtn: {
      minHeight: 36,
    },
    statusPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
  });
