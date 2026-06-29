import React from "react";
import { NumberPickerField } from "../fields/NumberPickerField";
import { TimePickerField } from "../fields/TimePickerField";
import { ReminderSection } from "../layout/ReminderSection";

type Props = {
  title?: string;
  time?: string;
  dose?: number;
  unit?: string;
  onPressTime: () => void;
  onPressDose: () => void;
};

export function ReminderDoseTimeBlock({
  title,
  time,
  dose,
  unit,
  onPressTime,
  onPressDose,
}: Props) {
  return (
    <ReminderSection title={title}>
      <TimePickerField value={time} onPress={onPressTime} />

      <NumberPickerField value={dose} unit={unit} onPress={onPressDose} />
    </ReminderSection>
  );
}
