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
      {/* 90% Section: Medication Information & Metadata */}
      <View style={styles.infoSection}>
        <View style={styles.medicationRow}>
          {/* Medication Icon */}
          <View style={styles.iconCircle}>
            <AppIcon
              name={entityIcon}
              size={20}
              color={theme.colors.action.primary}
            />
          </View>

          {/* Medication Name & Dose/Unit underneath */}
          <View style={styles.textContainer}>
            <View style={styles.titleRow}>
              <AppText
                variant="bodyMd"
                weight="bold"
                color={isMissed ? "error" : "primary"}
                numberOfLines={1}
                style={styles.titleText}
              >
                {title}
              </AppText>
              {item.note && !isSnoozed && (
                <AppIcon
                  name="FileText"
                  size={14}
                  color={theme.colors.text.tertiary}
                />
              )}
              <View style={styles.timeTag}>
                <AppText variant="captionMd" color="secondary" weight="medium">
                  {toPersianDigits(time)}
                  {period ? ` ${period}` : ""}
                </AppText>
                {shownTime ? (
                  <AppText variant="captionSm" color="tertiary">
                    زمان ثبت
                  </AppText>
                ) : null}
              </View>
            </View>

            {/* Dose and Unit placed underneath the name */}
            {!!dose && !isMeasurement ? (
              <AppText variant="captionMd" color="secondary">
                {toPersianDigits(dose)}
              </AppText>
            ) : null}
          </View>
        </View>

        {/* Badges / Status row */}
        {(inventory?.remainingCount !== undefined ||
          effectiveSyncState ||
          isCompleted ||
          isSkipped ||
          isMissed ||
          isSnoozed) && (
          <View style={styles.metaRow}>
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
          </View>
        )}

        {/* Secondary Action Buttons */}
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

      {/* 10% Section: Circular Quick-Action Target */}
      <View style={styles.actionCircleSection}>
        {(isPending || isSnoozed) && !hideActions && onComplete ? (
          <Pressable
            testID="quick-action-circle"
            accessibilityRole="button"
            accessibilityLabel={
              isMeasurement
                ? "ورود مقدار"
                : isActivity
                  ? "ثبت فعالیت"
                  : isSymptom
                    ? "ثبت حال و علائم"
                    : "ثبت سریع مصرف دارو"
            }
            onPress={(e) => {
              e.stopPropagation();
              onComplete();
            }}
            style={({ pressed }) => [
              styles.quickCircle,
              pressed && {
                opacity: 0.7,
                backgroundColor: theme.colors.action.primarySoft,
              },
            ]}
          >
            {isLoadingAction ? (
              <Spinner size="small" />
            ) : (
              <AppIcon
                name="Check"
                size={18}
                color={theme.colors.action.primary}
              />
            )}
          </Pressable>
        ) : isCompleted ? (
          <View style={[styles.quickCircle, styles.quickCircleCompleted]}>
            <AppIcon
              name="Check"
              size={18}
              color={theme.colors.status.success}
            />
          </View>
        ) : isSkipped ? (
          <View style={[styles.quickCircle, styles.quickCircleMuted]}>
            <AppIcon
              name="Minus"
              size={16}
              color={theme.colors.text.tertiary}
            />
          </View>
        ) : isMissed ? (
          <View style={[styles.quickCircle, styles.quickCircleMissed]}>
            <AppIcon
              name="TriangleAlert"
              size={16}
              color={theme.colors.status.error}
            />
          </View>
        ) : (
          <View style={[styles.quickCircle, styles.quickCircleMuted]} />
        )}
      </View>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      marginBottom: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    infoSection: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    medicationRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    iconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    textContainer: {
      flex: 1,
      gap: 2,
    },
    titleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 6,
    },
    titleText: {
      flexShrink: 1,
    },
    timeTag: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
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
    statusPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    actions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    actionBtn: {
      minHeight: 34,
      paddingHorizontal: theme.spacing.sm,
    },
    actionCircleSection: {
      alignItems: "center",
      justifyContent: "center",
      paddingStart: theme.spacing.xs,
    },
    quickCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    quickCircleCompleted: {
      borderColor: theme.colors.status.success,
      backgroundColor: theme.colors.status.successSoft,
    },
    quickCircleMuted: {
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.primary,
    },
    quickCircleMissed: {
      borderColor: theme.colors.status.error,
      backgroundColor: theme.colors.status.warningSoft,
    },
  });
