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
  const [unitOpen, setUnitOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState("");
  const [clearTarget, setClearTarget] = useState(false);

  const details = draft.measurementDetails;
  const activityDetails = draft.activityDetails;

  // Measurement unit handling
  const unit = selectedUnit || details?.unitCode || "";
  const units = details?.allowedUnitCodes?.length
    ? details.allowedUnitCodes
    : details?.unitCode
      ? [details.unitCode]
      : [];

  // Activity unit handling
  const activityUnit = selectedUnit || activityDetails?.unitCode || "دقیقه";

  const parsed = times.map(timeStringToTimeOfDay);
  const valid =
    (targetType !== "measurement" || !!unit) &&
    (mode === "demand" ||
      (times.length > 0 &&
        times.length <= 24 &&
        (mode !== "weekdays" || days.length > 0) &&
        parsed.every(Boolean) &&
        new Set(times).size === times.length));

  const chooseUnit = (next: string) => {
    if (next === (targetType === "activity" ? activityUnit : unit)) {
      setUnitOpen(false);
      return;
    }
    const apply = () => {
      setSelectedUnit(next);
      if (targetType === "measurement") {
        setClearTarget(true);
      }
      setUnitOpen(false);
    };
    if (targetType === "measurement" && details?.targetConfig && !clearTarget) {
      Alert.alert(
        "تغییر واحد",
        "هدف قبلی با واحد دیگری وارد شده است. با تغییر واحد، هدف پاک می‌شود تا مقدار اشتباه ثبت نشود.",
        [
          { text: "انصراف", style: "cancel" },
          { text: "تغییر واحد و پاک کردن هدف", onPress: apply },
        ],
      );
    } else {
      apply();
    }
  };

  const submit = () => {
    if (!valid || (targetType === "measurement" && !details)) return;
    if (targetType === "measurement" && details) {
      setMeasurementDetails({
        ...details,
        unitCode: unit,
        targetConfig: clearTarget ? undefined : details.targetConfig,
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

      <View style={styles.section}>
        <MedicationDetailRow
          label="الگوی تکرار"
          value={measurementFrequencyLabel(frequency)}
          onPress={() => setFrequencyOpen(true)}
        />
      </View>

      <View style={styles.details}>
        <AppText variant="headingSm" weight="bold" align="right">
          جزئیات یادآور
        </AppText>
        {mode !== "demand" ? (
          <>
            <AppText variant="bodySm" color="secondary" align="right">
              ساعت‌های یادآوری
            </AppText>
            {times.map((time, index) => (
              <View key={index} style={styles.entry}>
                <View style={styles.entryField}>
                  <MedicationDetailRow
                    compact
                    label={`نوبت ${toPersianDigits(index + 1)}`}
                    value={toPersianDigits(time)}
                    onPress={() => setTimeIndex(index)}
                  />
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
              style={styles.add}
            >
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
              ? "برای این برنامه یادآوری زمان‌بندی‌شده ساخته نمی‌شود. مسیر ثبت دستی این برنامه در اپ هنوز در دسترس نیست."
              : "برای این برنامه یادآوری زمان‌بندی‌شده ساخته نمی‌شود."}
          </AppText>
        )}

        {targetType === "measurement" ? (
          <MedicationDetailRow
            label="واحد اندازه‌گیری"
            value={unit || "—"}
            disabled={units.length <= 1}
            onPress={() => setUnitOpen(true)}
          />
        ) : null}

        {clearTarget ? (
          <AppText variant="captionMd" color="secondary" align="right">
            هدف قبلی به‌دلیل تغییر واحد حذف خواهد شد.
          </AppText>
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

      <Dialog
        visible={unitOpen}
        title={
          targetType === "activity"
            ? "انتخاب واحد فعالیت"
            : "انتخاب واحد اندازه‌گیری"
        }
        onClose={() => setUnitOpen(false)}
      >
        <View style={styles.wheel}>
          {(targetType === "activity" ? ACTIVITY_UNITS : units).map((code) => {
            const currentSelected =
              targetType === "activity" ? activityUnit : unit;
            return (
              <Pressable
                key={code}
                accessibilityRole="radio"
                accessibilityLabel={code}
                accessibilityState={{ checked: code === currentSelected }}
                onPress={() => chooseUnit(code)}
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
                    size={theme.icons.md}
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
      gap: theme.spacing.xxs,
    },
    section: {
      marginTop: theme.spacing.md,
    },
    details: {
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm,
    },
    entry: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },
    entryField: {
      flex: 1,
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
    add: {
      alignSelf: "flex-end",
      minHeight: theme.accessibility.touchTarget,
      justifyContent: "center",
      paddingHorizontal: theme.spacing.sm,
    },
    addText: {
      color: theme.colors.action.primary,
    },
    wheel: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    unitOption: {
      minHeight: theme.accessibility.touchTarget,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
    },
  });
}
