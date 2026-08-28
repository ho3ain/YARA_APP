import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { DatePickerField as DateSelectionField } from "../forms/ui/fields/DatePickerField";
import { NumberPickerField as DoseStepperField } from "../forms/ui/fields/NumberPickerField";
import { TimePickerField as TimeSelectionField } from "../forms/ui/fields/TimePickerField";

type ReminderScheduleSectionProps = {
  title?: string;
  showStartDate?: boolean;
  startDateLabel?: string;
  startDateValue?: string;
  onPressStartDate?: () => void;

  timeLabel?: string;
  timeValue?: string;
  onPressTime: () => void;

  doseLabel?: string;
  doseValue: number;
  unitLabel?: string;
  onIncreaseDose: () => void;
  onDecreaseDose: () => void;

  startDateHint?: string;
  timeHint?: string;
  doseHint?: string;

  startDateError?: string;
  timeError?: string;
  doseError?: string;

  minDose?: number;
  maxDose?: number;
  disabled?: boolean;
};

export function ReminderScheduleSection({
  title,
  showStartDate = false,
  startDateLabel = "تاریخ شروع",
  startDateValue,
  onPressStartDate,

  timeLabel = "زمان",
  timeValue,
  onPressTime,

  doseLabel = "دوز",
  doseValue,
  unitLabel,

  onIncreaseDose,
  onDecreaseDose,

  startDateHint,
  timeHint,
  doseHint,

  startDateError,
  timeError,
  doseError,

  minDose = 1,
  maxDose = 99,
  disabled = false,
}: ReminderScheduleSectionProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Card variant="outlined" padding="md" style={styles.card}>
      {title ? (
        <AppText variant="labelLg" style={styles.title}>
          {title}
        </AppText>
      ) : null}

      <View style={styles.content}>
        {showStartDate ? (
          <DateSelectionField
            label={startDateLabel}
            value={startDateValue}
            onPress={onPressStartDate ?? (() => {})}
            hint={startDateHint}
            error={startDateError}
            disabled={disabled}
          />
        ) : null}

        <TimeSelectionField
          label={timeLabel}
          value={timeValue}
          onPress={onPressTime}
          hint={timeHint}
          error={timeError}
          disabled={disabled}
        />

        <DoseStepperField
          label={doseLabel}
          value={doseValue}
          unitLabel={unitLabel}
          onIncrease={onIncreaseDose}
          onDecrease={onDecreaseDose}
          hint={doseHint}
          error={doseError}
          min={minDose}
          max={maxDose}
          disabled={disabled}
        />
      </View>
    </Card>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: {
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
    },

    title: {
      color: theme.colors.text.primary,
      marginBottom: theme.spacing.md,
    },

    content: {
      gap: theme.spacing.md,
    },
  });
