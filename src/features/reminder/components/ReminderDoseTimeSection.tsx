import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { TimeValue } from "@/src/features/treatment/types/timePicker";
import { formatReminderTime } from "@/src/features/reminder/utils/medicationReminderDetails";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { NumberPickerField as DoseStepperField } from "../forms/ui/fields/NumberPickerField";
import { TimePickerField as TimeSelectionField } from "../forms/ui/fields/TimePickerField";

type ReminderDoseTimeSectionProps = {
  title: string;
  timeValue: TimeValue | null;
  doseValue: number | null;
  unitLabel?: string;
  timePlaceholder?: string;
  dosePlaceholder?: string;
  timeErrorText?: string;
  doseErrorText?: string;
  timeHintText?: string;
  doseHintText?: string;
  onPressTime: () => void;
  onPressDose: () => void;
};

export function ReminderDoseTimeSection({
  title,
  timeValue,
  doseValue,
  unitLabel,
  timePlaceholder = "انتخاب زمان",
  dosePlaceholder = "انتخاب دوز",
  timeErrorText,
  doseErrorText,
  timeHintText,
  doseHintText,
  onPressTime,
  onPressDose,
}: ReminderDoseTimeSectionProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <AppText variant="titleSm" color="primary" style={styles.title}>
        {title}
      </AppText>

      <View style={styles.fieldsContainer}>
        <TimeSelectionField
          value={formatReminderTime(timeValue) || undefined}
          placeholder={timePlaceholder}
          errorText={timeErrorText}
          hintText={timeHintText}
          onPress={onPressTime}
        />

        <DoseStepperField
          value={doseValue ?? undefined}
          unitLabel={unitLabel}
          placeholder={dosePlaceholder}
          errorText={doseErrorText}
          hintText={doseHintText}
          onPress={onPressDose}
        />
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      width: "100%",
      gap: theme.spacing.md,
    },

    title: {
      marginBottom: theme.spacing.xs,
    },

    fieldsContainer: {
      gap: theme.spacing.md,
    },
  });
