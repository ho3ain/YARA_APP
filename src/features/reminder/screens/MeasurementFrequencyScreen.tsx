import React, { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { AnimatedSwitchCard } from "@/src/components/motion/AnimatedSwitchCard";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { toPersianDigits } from "@/src/utils/digits";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { MedicationValueWheel } from "../components/medication/MedicationCycleDialog";
import { MedicationDetailRow } from "../components/medication/MedicationDetailRow";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { WEEKDAYS } from "../forms/utils/weekday.helpers";

export type MeasurementMode = "daily" | "interval" | "weekdays" | "demand";
export type MeasurementFrequency = {
  mode: MeasurementMode;
  dayCount: number;
  days: number[];
};
const WEEKDAY_NAMES = [
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنج‌شنبه",
  "جمعه",
  "شنبه",
];
const OPTIONS: { id: MeasurementMode; title: string; subtitle: string }[] = [
  { id: "daily", title: "هر روز", subtitle: "هر روز در ساعت‌های انتخابی" },
  {
    id: "interval",
    title: "هر چند روز یک‌بار",
    subtitle: "با فاصلهٔ مشخص بین روزها",
  },
  {
    id: "weekdays",
    title: "روزهای مشخص هفته",
    subtitle: "فقط در روزهای انتخابی",
  },
  { id: "demand", title: "در صورت نیاز", subtitle: "بدون یادآور زمان‌بندی‌شده" },
];

export function MeasurementFrequencyScreen({
  visible,
  value,
  onCancel,
  onConfirm,
  heading = "این شاخص را چه زمانی ثبت می‌کنید؟",
}: {
  visible: boolean;
  value: MeasurementFrequency;
  onCancel: () => void;
  onConfirm: (next: MeasurementFrequency) => void;
  heading?: string;
}) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onCancel}
    >
      {visible ? (
        <FrequencySession
          value={value}
          onCancel={onCancel}
          onConfirm={onConfirm}
          heading={heading}
        />
      ) : null}
    </Modal>
  );
}

function FrequencySession({
  value,
  onCancel,
  onConfirm,
  heading,
}: {
  value: MeasurementFrequency;
  onCancel: () => void;
  onConfirm: (next: MeasurementFrequency) => void;
  heading: string;
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [mode, setMode] = useState(value.mode);
  const [dayCount, setDayCount] = useState(value.dayCount);
  const [days, setDays] = useState(value.days);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [wheelValue, setWheelValue] = useState(value.dayCount);

  return (
    <ReminderScreenLayout
      title="انتخاب الگوی تکرار"
      onBack={onCancel}
      onSubmit={() => onConfirm({ mode, dayCount, days })}
      submitLabel="تأیید"
      submitDisabled={mode === "weekdays" && days.length === 0}
      wizardStep={2}
      wizardTotal={3}
      wizardLabel="پیشرفت ثبت یادآور"
    >
      <View style={styles.heading}>
        <AppText
          variant="headingSm"
          weight="bold"
          align="right"
          numberOfLines={1}
        >
          {heading}
        </AppText>
      </View>
      <View style={styles.list}>
        {OPTIONS.map((option) => (
          <AnimatedSwitchCard
            key={option.id}
            title={option.title}
            subtitle={option.subtitle}
            selected={mode === option.id}
            onChange={(enabled) => {
              if (enabled) setMode(option.id);
            }}
          >
            {option.id === "interval" ? (
              <MedicationDetailRow
                label="فاصلهٔ تکرار"
                value={`هر ${toPersianDigits(dayCount)} روز`}
                onPress={() => {
                  setWheelValue(dayCount);
                  setWheelOpen(true);
                }}
              />
            ) : option.id === "weekdays" ? (
              <View style={styles.row}>
                {WEEKDAYS.map((day) => (
                  <Pressable
                    key={day.id}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`روز ${WEEKDAY_NAMES[day.id]}`}
                    accessibilityState={{ checked: days.includes(day.id) }}
                    onPress={() =>
                      setDays((previous) =>
                        previous.includes(day.id)
                          ? previous.filter((id) => id !== day.id)
                          : [...previous, day.id],
                      )
                    }
                    style={[
                      styles.dayChip,
                      days.includes(day.id) && styles.chipSelected,
                    ]}
                  >
                    <AppText
                      variant="bodySm"
                      weight="medium"
                      style={
                        days.includes(day.id) ? styles.selectedText : undefined
                      }
                    >
                      {day.label}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </AnimatedSwitchCard>
        ))}
      </View>
      <Dialog
        visible={wheelOpen}
        title="فاصلهٔ تکرار"
        onClose={() => setWheelOpen(false)}
      >
        {wheelOpen ? (
          <View style={styles.wheel}>
            <MedicationValueWheel
              standalone
              title="فاصلهٔ تکرار"
              values={Array.from({ length: 365 }, (_, i) => i + 1)}
              value={wheelValue}
              onChange={setWheelValue}
              unit="روز"
            />
            <Button
              title="تأیید فاصله"
              onPress={() => {
                setDayCount(wheelValue);
                setWheelOpen(false);
              }}
              fullWidth
            />
          </View>
        ) : null}
      </Dialog>
    </ReminderScreenLayout>
  );
}

export function measurementFrequencyLabel(
  value: MeasurementFrequency,
): string {
  if (value.mode === "demand") return "در صورت نیاز";
  if (value.mode === "daily") return "هر روز";
  if (value.mode === "interval")
    return `هر ${toPersianDigits(value.dayCount)} روز`;
  return WEEKDAYS.filter((day) => value.days.includes(day.id))
    .map((day) => WEEKDAY_NAMES[day.id])
    .join("، ");
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    heading: {
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.xs,
    },
    list: {
      gap: theme.spacing.md,
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    dayChip: {
      flex: 1,
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.md,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.primary,
    },
    chipSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primary,
    },
    selectedText: {
      color: theme.colors.text.inverse,
    },
    wheel: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.md,
    },
  });
}
