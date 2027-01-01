import { Button } from "@/src/components/ui/Button";
import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useEffect, useState } from "react";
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
import {
  medicationAppearanceColor,
  medicationAppearanceFallbackInk,
  medicationAppearanceFill,
  medicationAppearanceInk,
} from "@/src/features/treatment/utils/medicationAppearance";
import { MedicationAppearanceGlyph } from "@/src/features/treatment/components/MedicationAppearanceGlyph";
import { dosageUnitWordFa } from "@/src/features/treatment/utils/medicationScheduleLabel";
import {
  activityCategoryIcon,
  measurementCategoryIcon,
} from "@/src/features/treatment/utils/catalogSearchPresentation";
import { isInjectableMedication } from "../types/injectionSite.types";
import {
  localMedicationPresentationOfRecord,
  resolveOccurrenceAppearance,
  resolveOccurrenceDosageForm,
  resolveOccurrenceTitle,
} from "../medicationPresentation";

/**
 * Truthful sync-state for one row, derived from the offline queue by the
 * screen — never fabricated (TS-TODAY-STATE-001). `queued` = the action is
 * accepted locally and waits for the network; `failed` = the queue already
 * retried at least once without success.
 */
export type RowSyncState = "queued" | "failed";

/** At or below this many units left, Today flags a refill warning (م۷). */
export const LOW_STOCK_THRESHOLD = 3;

interface Props {
  item: ReminderOccurrence;
  onPress: () => void;
  /**
   * T-09 (FEAT-002): the screen's time-group already decided this row is
   * overdue past the due window. The card answers with a soft red
   * BACKGROUND only — text colors never change for overdue.
   */
  overdue?: boolean;
  /**
   * R-07 (FEAT-002): server inventory for this medication from
   * `GET /medication/my/inventory/{patientMedicationId}`.
   * `undefined` = not applicable/loading (local sources may still apply);
   * `null` = the server has no inventory record — show no inventory label.
   */
  serverRemainingCount?: number | null;
  /** Omitted on read-only (past) days — the buttons are simply not rendered. */
  onComplete?: () => void;
  onSkip?: () => void;
  isLoadingAction?: boolean;
  isCompleting?: boolean;
  hideActions?: boolean;
  hideTime?: boolean;
  syncState?: RowSyncState;
}

export function ReminderTimelineItem({
  item,
  onPress,
  overdue = false,
  serverRemainingCount,
  onComplete,
  onSkip,
  isLoadingAction,
  isCompleting = false,
  hideActions,
  hideTime = false,
  syncState,
}: Props) {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  // Tick every 30s so alarm-window styling stays accurate without an impure
  // Date.now() read during render.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const clockFormat = useSettingsStore((state) => state.server.clock_format);
  const timePolicy = useSettingsStore(
    (state) => state.server.recorded_time_policy,
  );

  // Lookup local record if available to check inventory and metadata
  const localOccurrence = parseLocalOccurrenceId(item.occurrence_id);
  const ownerUserId = useAuthStore((state) => state.user?.user_id);
  const localRecord = useLocalMedicationReminderStore((state) =>
    state.records.find((record) => {
      if (ownerUserId && record.ownerUserId && record.ownerUserId !== ownerUserId) return false;
      if (localOccurrence && record.localId === localOccurrence.localId) return true;
      const entityId = item.reminder?.entity_id ?? item.reminder_id;
      if (record.localId === entityId || record.server?.planId === entityId) return true;
      const pmId =
        item.reminder?.patient_medication_id ??
        item.reminder?.entity?.patient_medication_id ??
        item.reminder?.metadata?.patient_medication_id;
      if (
        pmId &&
        (record.server?.patientMedicationId === pmId ||
          (record.submission?.patientMedication as { patient_medication_id?: string } | undefined)?.patient_medication_id === pmId)
      ) {
        return true;
      }
      return false;
    }),
  );
  const management = localRecord
    ? getLocalMedicationManagement(localRecord)
    : undefined;
  // R-07: a settled server answer wins — a count shows it, `null` (404)
  // hides the label entirely. Only rows the server inventory query does not
  // apply to (no server patient-medication id / still loading) fall back to
  // the device-local counts.
  const remainingCount =
    serverRemainingCount !== undefined
      ? (serverRemainingCount ?? undefined)
      : typeof management?.inventory?.remainingCount === "number"
        ? management.inventory.remainingCount
        : typeof item.reminder?.inventory?.remaining_count === "number"
          ? item.reminder.inventory.remaining_count
          : typeof localRecord?.submission?.inventory?.remaining_count === "number"
            ? localRecord.submission.inventory.remaining_count
            : typeof localRecord?.draft?.inventory?.currentQuantity === "number"
              ? localRecord.draft.inventory.currentQuantity
              : undefined;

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

  // Title + appearance come from the shared Today resolver so pending
  // rows, completed rows and unresolved rows all show the medication the
  // user actually registered (local record first, server hydration next).
  const localPresentation = localRecord
    ? localMedicationPresentationOfRecord(localRecord)
    : undefined;
  const title = resolveOccurrenceTitle(item, localPresentation);
  const { icon: appearanceIcon, color: appearanceColor } =
    resolveOccurrenceAppearance(item, localPresentation);
  const dosageForm =
    resolveOccurrenceDosageForm(item) ||
    localRecord?.draft?.medication?.dosageForm;

  const dosageUnit = dosageUnitWordFa(dosageForm);
  // T-08 (FEAT-002, decision 2): the amount is the dose override when the
  // server carries one, else the plan's scheduled quantity. When neither
  // exists, NO amount is shown — the old hardcoded "1" fabricated «۱ واحد».
  const rawDose =
    item.override_dose ||
    item.reminder?.schedule_config?.quantity_per_dose ||
    "";
  const formattedDose = rawDose
    ? `${toPersianDigits(String(rawDose))} ${dosageUnit}`
    : "";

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

  const normStatus = item.status?.toUpperCase();
  const isSnoozed =
    item.note?.includes("به تعویق افتاده") &&
    (normStatus === "DUE" || normStatus === "PENDING");
  const isPending =
    (normStatus === "DUE" || normStatus === "PENDING") && !isSnoozed;
  const isCompleted = normStatus === "COMPLETED";
  const isRowDone = isCompleted || Boolean(isCompleting);
  const isSkipped = normStatus === "SKIPPED";
  const isMissed = normStatus === "MISSED";

  const dueTimeMs = new Date(item.override_time ?? item.due_at).getTime();
  const isDueOrPast =
    !isRowDone &&
    !isSkipped &&
    !isMissed &&
    !Number.isNaN(dueTimeMs) &&
    dueTimeMs <= nowMs;
  const isAlarmActive =
    !isRowDone &&
    !isSkipped &&
    !isMissed &&
    !Number.isNaN(dueTimeMs) &&
    nowMs >= dueTimeMs &&
    nowMs <= dueTimeMs + 10 * 60 * 1000;

  const category =
    (item.reminder?.metadata?.category as string | undefined) ||
    (item.reminder?.schedule_config?.metadata?.category as string | undefined) ||
    (item.reminder?.entity as { category?: string } | undefined)?.category;

  const entityIcon = isMeasurement
    ? (appearanceIcon ? (appearanceIcon as any) : measurementCategoryIcon(category || title))
    : isActivity
      ? (appearanceIcon ? (appearanceIcon as any) : activityCategoryIcon(category || title))
      : isSymptom
        ? "Smile"
        : isInjectable
          ? "Syringe"
          : "Pill";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`مشاهده جزئیات ${title}`}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: isRowDone
            ? theme.colors.background.secondary
            : overdue
              ? theme.colors.status.errorSoft
              : theme.colors.background.surface,
          borderColor: theme.colors.border.secondary,
          borderWidth: 1,
          ...theme.shadows.xs,
          opacity: isRowDone ? 0.52 : pressed ? theme.motion.pressed.opacity : 1,
        },
      ]}
    >
      <View style={styles.infoSection}>
        <View style={styles.medicationRow}>
          {/* Medication Icon — T-08 (decision 3): a medication row with no
              resolved icon shows nothing at all (no fallback glyph, no empty
              circle). Measurement/activity/symptom rows keep category icons. */}
          {!isMeasurement &&
          !isActivity &&
          !isSymptom &&
          !appearanceIcon ? null : (
            <View
              style={[
                styles.iconCircle,
                appearanceColor &&
                !isMeasurement &&
                !isActivity &&
                !isSymptom
                  ? {
                      backgroundColor: medicationAppearanceColor(
                        theme,
                        appearanceColor,
                      ),
                    }
                  : null,
              ]}
            >
              {isMeasurement || isActivity || isSymptom ? (
                <AppIcon
                  name={entityIcon}
                  size={20}
                  color={theme.colors.action.primary}
                />
              ) : (
                <MedicationAppearanceGlyph
                  icon={appearanceIcon}
                  dosageForm={dosageForm}
                  size={20}
                  color={
                    appearanceColor
                      ? medicationAppearanceInk(theme, appearanceColor)
                      : theme.colors.action.primary
                  }
                  fill={
                    appearanceColor
                      ? medicationAppearanceFill(theme, appearanceColor)
                      : undefined
                  }
                  fallbackColor={
                    appearanceColor
                      ? medicationAppearanceFallbackInk(theme, appearanceColor)
                      : theme.colors.action.primary
                  }
                />
              )}
            </View>
          )}

          {/* Medication Name & Dose/Unit underneath */}
          <View style={styles.textContainer}>
            <View style={styles.titleRow}>
              <AppText
                variant="bodyLg"
                weight="bold"
                color={
                  isMissed || isDueOrPast
                    ? "error"
                    : isRowDone
                      ? "secondary"
                      : "primary"
                }
                numberOfLines={1}
                align="right"
                style={[
                  styles.titleText,
                  isRowDone ? styles.titleTextDone : null,
                  isDueOrPast && !isRowDone
                    ? { color: theme.colors.status.error }
                    : null,
                ]}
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
              {!hideTime ? (
                <View style={styles.timeTag}>
                  <AppText
                    variant="captionMd"
                    color="secondary"
                    weight="medium"
                  >
                    {toPersianDigits(time)}
                    {period ? ` ${period}` : ""}
                  </AppText>
                  {shownTime ? (
                    <AppText variant="captionSm" color="tertiary">
                      زمان ثبت
                    </AppText>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* Dose and Unit or Inventory placed underneath the name */}
            {!isMeasurement && !isActivity && !isSymptom ? (
              formattedDose || remainingCount !== undefined ? (
              <View style={styles.doseRow}>
                {formattedDose ? (
                  <AppText
                    variant="captionMd"
                    color="secondary"
                    align="right"
                  >
                    {formattedDose}
                  </AppText>
                ) : null}
                {remainingCount !== undefined ? (
                  <View style={styles.inventoryBadge}>
                    <AppIcon
                      name="Package"
                      size={12}
                      color={theme.colors.text.tertiary}
                    />
                    <AppText
                      variant="captionMd"
                      color="tertiary"
                      weight="medium"
                    >
                      {`موجودی: ${toPersianDigits(remainingCount)} ${dosageUnit}`}
                    </AppText>
                  </View>
                ) : null}
              </View>
              ) : null
            ) : isMeasurement ? (
              item.reminder?.schedule_config?.unit ||
              item.reminder?.metadata?.unit ? (
                <AppText
                  variant="captionMd"
                  color="secondary"
                  align="right"
                >
                  {`واحد: ${item.reminder?.schedule_config?.unit || item.reminder?.metadata?.unit}`}
                </AppText>
              ) : null
            ) : null}
          </View>
        </View>

        {/* Badges / Status row */}
        {(effectiveSyncState === "failed" ||
          isCompleted ||
          isSkipped ||
          isMissed ||
          isSnoozed ||
          isCompleting ||
          (remainingCount !== undefined &&
            remainingCount <= LOW_STOCK_THRESHOLD)) && (
          <View style={styles.metaRow}>
            {isCompleting && (
              <View style={styles.statusPill} testID="today-saving-indicator">
                <AppIcon
                  name="LoaderCircle"
                  size={theme.icons.sm}
                  color={theme.colors.status.info}
                />
                <AppText variant="captionMd" color="info">
                  در حال ثبت...
                </AppText>
              </View>
            )}
            {!isRowDone &&
              !isSkipped &&
              !isMissed &&
              remainingCount !== undefined &&
              remainingCount <= LOW_STOCK_THRESHOLD && (
                <View style={styles.statusPill} testID="today-low-stock-warning">
                  <AppIcon
                    name="TriangleAlert"
                    size={theme.icons.sm}
                    color={theme.colors.status.warning}
                  />
                  <AppText variant="captionMd" color="warning">
                    موجودی رو به اتمام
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

        {/* Inline actions for actionable rows only. TodayScreen supplies
            `onSkip` here; the quick-complete circle outside the card owns
            `onComplete`, so no duplicate completion control is rendered. */}
        {!hideActions &&
        !isRowDone &&
        !isSkipped &&
        !isMissed &&
        (onSkip || onComplete) ? (
          <View style={styles.actions}>
            {onSkip ? (
              <Button
                title="رد کردن"
                variant="ghost"
                size="sm"
                disabled={isLoadingAction}
                onPress={onSkip}
                testID={`skip-action-${item.occurrence_id}`}
              />
            ) : null}
            {onComplete ? (
              <Button
                title="تأیید مصرف"
                variant="outline"
                size="sm"
                disabled={isLoadingAction}
                onPress={onComplete}
                testID={`complete-action-${item.occurrence_id}`}
              />
            ) : null}
          </View>
        ) : null}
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
      borderRadius: theme.radius["2xl"],
      borderWidth: 1,
      width: "100%",
    },
    infoSection: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    medicationRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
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
    titleTextDone: {
      textDecorationLine: "none",
      opacity: 0.85,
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
    doseRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      marginTop: 2,
    },
    inventoryBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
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
  });
