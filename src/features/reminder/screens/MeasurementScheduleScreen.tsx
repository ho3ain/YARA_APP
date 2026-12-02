import React, { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Dialog } from "@/src/components/ui/Dialog";
import { localTodayKey } from "@/src/shared/calendar/localDate";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import { MedicationDetailRow } from "../components/medication/MedicationDetailRow";
import { ReminderTimePickerModal } from "../components/time-picker/ReminderTimePickerModal";
import { nextMeasurementEntryTime } from "../engine/measurementEntryTimes";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { timeStringToTimeOfDay } from "../forms/utils/draftPatternMapping";
import { timeValueToString } from "../forms/utils/timeAdapter";
import {
  MeasurementFrequencyScreen,
  measurementFrequencyLabel,
  type MeasurementFrequency,
} from "./MeasurementFrequencyScreen";
import { useReminderDraftStore } from "../state/reminderDraftStore";

const ACTIVITY_UNITS = [
  "دقیقه",
  "ساعت",
  "قدم",
  "متر",
  "کیلومتر",
  "لیوان",
  "نوبت",
  "بار",
  "صفحه",
  "کالری",
];

export function MeasurementScheduleScreen({
  onBack,
  onContinue,
  targetType = "measurement",
}: {
  onBack: () => void;
  onContinue: () => void;
  targetType?: "measurement" | "activity" | "mood";
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const {
    draft,
    setPattern,
    setSchedule,
    setStartDate,
    setMeasurementDetails,
    setActivityDetails,
  } = useReminderDraftStore();
  const [frequency, setFrequency] = useState<MeasurementFrequency>({
    mode: "daily",
    dayCount: 3,
    days: [6, 1, 3],
  });
  const [frequencyOpen, setFrequencyOpen] = useState(false);
  const { mode, dayCount, days } = frequency;
  const [times, setTimes] = useState<string[]>(["08:00"]);
  const [timeIndex, setTimeIndex] = useState<number | null>(null);
  const [activityUnitOpen, setActivityUnitOpen] = useState(false);
  const [selectedActivityUnit, setSelectedActivityUnit] = useState("");

  const details = draft.measurementDetails;
  const activityDetails = draft.activityDetails;

  const unit = details?.unitCode || "%";

  // Activity unit handling
  const activityUnit = selectedActivityUnit || activityDetails?.unitCode || "دقیقه";

  const parsed = times.map(timeStringToTimeOfDay);
  const valid =
    (mode === "demand" ||
      (times.length > 0 &&
        times.length <= 24 &&
        (mode !== "weekdays" || days.length > 0) &&
        parsed.every(Boolean) &&
        new Set(times).size === times.length));

  const chooseActivityUnit = (next: string) => {
    setSelectedActivityUnit(next);
    setActivityUnitOpen(false);
  };

  const submit = () => {
    if (!valid || (targetType === "measurement" && !details)) return;
    if (targetType === "measurement" && details) {
      setMeasurementDetails({
        ...details,
        unitCode: unit,
      });
    } else if (targetType === "activity" && activityDetails) {
      setActivityDetails({
        ...activityDetails,
        unitCode: activityUnit,
      });
    }

    setPattern(
      mode === "demand"
        ? "none"
        : mode === "weekdays"
          ? "weekly"
          : mode === "interval" && dayCount > 1
            ? "everyXDays"
            : "daily",
    );
    setSchedule(
      mode === "demand"
        ? {}
        : {
            times: parsed.filter(
              (t): t is NonNullable<typeof t> => t !== null,
            ),
            ...(mode === "weekdays"
              ? { daysOfWeek: days }
              : mode === "interval" && dayCount > 1
                ? { everyXDays: dayCount }
                : {}),
          },
    );
    setStartDate(draft.startDate ?? localTodayKey());
    onContinue();
  };

  const heading =
    targetType === "measurement"
      ? "این شاخص را چه زمانی ثبت می‌کنید؟"
      : targetType === "activity"
        ? "این فعالیت را چه زمانی انجام می‌دهید؟"
        : "چه زمانی حال و علائم خود را ثبت می‌کنید؟";

  const displayName =
    targetType === "measurement"
      ? details?.displayName
      : targetType === "activity"
        ? draft.activityDetails?.displayName
        : "حال و علائم";

  return (
    <ReminderScreenLayout
      title="الگوی تکرار"
      onBack={onBack}
      onSubmit={submit}
      submitDisabled={!valid}
      submitLabel="ادامه"
      wizardStep={2}
      wizardTotal={3}
      wizardLabel="پیشرفت ثبت یادآور"
    >
      <View style={styles.heading}>
        {displayName ? (
          <AppText
            variant="captionMd"
            color="tertiary"
            align="right"
            numberOfLines={1}
          >
            {displayName}
          </AppText>
        ) : null}
        <AppText
          variant="headingSm"
          weight="bold"
          align="right"
          numberOfLines={1}
        >
          {heading}
        </AppText>
      </View>

      {/* Prominent boxed card for Frequency / Pattern */}
      <View style={styles.frequencyCard}>
        <MedicationDetailRow
          label="الگوی تکرار"
          value={measurementFrequencyLabel(frequency)}
          onPress={() => setFrequencyOpen(true)}
        />
      </View>

      <View style={styles.details}>
        {/* Subtle small section label */}
        <AppText
          variant="captionMd"
          weight="medium"
          color="secondary"
          align="right"
          style={styles.sectionLabel}
        >
          جزئیات یادآور
        </AppText>

        {mode !== "demand" ? (
          <>
            {times.map((time, index) => (
              <View key={index} style={styles.entry}>
                <View style={styles.entryField}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`نوبت ${toPersianDigits(index + 1)}: ${toPersianDigits(time)}`}
                    onPress={() => setTimeIndex(index)}
                    style={({ pressed }) => [
                      styles.timePickerButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.timeValueWrapper}>
                      <AppText
                        variant="bodyMd"
                        weight="medium"
                        style={styles.timeLabel}
                      >
                        {`نوبت ${toPersianDigits(index + 1)}`}
                      </AppText>
                      <View style={styles.timeBadge}>
                        <AppText variant="bodyMd" weight="bold" color="primary">
                          {toPersianDigits(time)}
                        </AppText>
                        <AppIcon
                          name="ChevronDown"
                          size={theme.icons.sm}
                          color={theme.colors.action.primary}
                        />
                      </View>
                    </View>
                  </Pressable>
                </View>
                <View style={styles.deleteSlot}>
                  {times.length > 1 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`حذف نوبت ${toPersianDigits(index + 1)}`}
                      onPress={() =>
                        setTimes((previous) =>
                          previous.filter((_, i) => i !== index),
                        )
                      }
                      style={styles.delete}
                    >
                      <AppIcon
                        name="Trash2"
                        size={theme.icons.md}
                        color={theme.colors.status.error}
                      />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="افزودن ساعت یادآوری"
              accessibilityState={{ disabled: times.length >= 24 }}
              disabled={times.length >= 24}
              onPress={() =>
                setTimes((previous) => [
                  ...previous,
                  nextMeasurementEntryTime(previous),
                ])
              }
              style={({ pressed }) => [
                styles.addSlotButton,
                pressed && styles.pressed,
              ]}
            >
              <AppIcon
                name="Plus"
                size={theme.icons.sm}
                color={theme.colors.action.primary}
              />
              <AppText variant="bodyMd" weight="bold" style={styles.addText}>
                افزودن ساعت یادآوری
              </AppText>
            </Pressable>

            {new Set(times).size !== times.length ? (
              <AppText variant="bodySm" color="error" align="right">
                ساعت‌های تکراری را تغییر دهید.
              </AppText>
            ) : null}
          </>
        ) : (
          <AppText variant="bodySm" color="secondary" align="right">
            {targetType === "measurement"
              ? "برای این برنامه یادآوری زمان‌بندی‌شده ساخته نمی‌شود."
              : "برای این برنامه یادآوری زمان‌بندی‌شده ساخته نمی‌شود."}
          </AppText>
        )}

        {/* Activity unit picker if targetType is activity */}
        {targetType === "activity" ? (
          <MedicationDetailRow
            label="واحد فعالیت"
            value={activityUnit || "—"}
            onPress={() => setActivityUnitOpen(true)}
          />
        ) : null}
      </View>

      <MeasurementFrequencyScreen
        visible={frequencyOpen}
        heading={heading}
        value={frequency}
        onCancel={() => setFrequencyOpen(false)}
        onConfirm={(value) => {
          setFrequency(value);
          setFrequencyOpen(false);
        }}
      />

      {/* Dialog for Activity unit selection */}
      <Dialog
        visible={activityUnitOpen}
        title="انتخاب واحد فعالیت"
        onClose={() => setActivityUnitOpen(false)}
      >
        <View style={styles.wheel}>
          {ACTIVITY_UNITS.map((code) => {
            const currentSelected = activityUnit;
            return (
              <Pressable
                key={code}
                accessibilityRole="radio"
                accessibilityLabel={code}
                accessibilityState={{ checked: code === currentSelected }}
                onPress={() => chooseActivityUnit(code)}
                style={styles.unitOption}
              >
                <AppText
                  variant="bodyMd"
                  weight={code === currentSelected ? "bold" : "regular"}
                >
                  {code}
                </AppText>
                {code === currentSelected ? (
                  <AppIcon
                    name="Check"
                    size={theme.icons.sm}
                    color={theme.colors.action.primary}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </Dialog>

      <ReminderTimePickerModal
        visible={timeIndex !== null}
        value={timeIndex === null ? undefined : times[timeIndex]}
        title="ساعت یادآوری"
        onCancel={() => setTimeIndex(null)}
        onConfirm={(value) => {
          if (timeIndex !== null)
            setTimes((previous) =>
              previous.map((time, i) =>
                i === timeIndex ? timeValueToString(value) : time,
              ),
            );
          setTimeIndex(null);
        }}
      />
    </ReminderScreenLayout>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    heading: {
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.md,
      gap: theme.spacing.xxs,
    },
    frequencyCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      marginBottom: theme.spacing.md,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 1,
    },
    details: {
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    sectionLabel: {
      marginBottom: 2,
    },
    entry: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginBottom: 4,
    },
    entryField: {
      flex: 1,
    },
    timePickerButton: {
      minHeight: theme.accessibility.touchTarget,
      justifyContent: "center",
    },
    timeValueWrapper: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.xs,
    },
    timeLabel: {
      textAlign: "right",
    },
    timeBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    deleteSlot: {
      width: theme.accessibility.touchTarget,
      minHeight: theme.accessibility.touchTarget,
    },
    delete: {
      minWidth: theme.accessibility.touchTarget,
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    addSlotButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 48,
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      marginTop: 4,
    },
    addText: {
      color: theme.colors.action.primary,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
    wheel: {
      maxHeight: 240,
    },
    unitOption: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 44,
      paddingHorizontal: theme.spacing.sm,
    },
  });
}
