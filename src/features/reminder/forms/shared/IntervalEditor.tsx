import React from "react";
import { NumberPickerField } from "../ui/fields/NumberPickerField";
import { ReminderFieldWrapper } from "../ui/fields/ReminderFieldWrapper";

type Props = {
  value: number;
  label?: string;
  onChange: (value: number) => void;
};

export function IntervalEditor({ value, onChange, label = "فاصله" }: Props) {
  return (
    <ReminderFieldWrapper label={label}>
      <NumberPickerField
        value={value}
        unit="ساعت"
        onPress={() => onChange(value + 1)}
      />
    </ReminderFieldWrapper>
  );
}
