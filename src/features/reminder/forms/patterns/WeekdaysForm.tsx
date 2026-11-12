import React, { useEffect, useRef } from "react";
import { WeekdaySelector } from "../shared/WeekdaySelector";
import { WeekdaysPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";
import { ReminderFieldWrapper } from "../ui/fields/ReminderFieldWrapper";
import { TimePickerField } from "../ui/fields/TimePickerField";
import { isValidTime } from "../utils/validation.helpers";

export function WeekdaysForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<WeekdaysPattern>) {
  const isValid = value.weekdays.length > 0 && isValidTime(value.time);
  const onValidationChangeRef = useRef(onValidationChange);
  useEffect(() => {
    onValidationChangeRef.current = onValidationChange;
  });

  useEffect(() => {
    onValidationChangeRef.current?.(isValid);
  }, [isValid]);

  return (
    <>
      <ReminderFieldWrapper label="روزهای هفته">
        <WeekdaySelector
          selected={value.weekdays}
          onToggle={(day) => {
            const exists = value.weekdays.includes(day);
            onChange({
              ...value,
              weekdays: exists
                ? value.weekdays.filter((d) => d !== day)
                : [...value.weekdays, day],
            });
          }}
        />
      </ReminderFieldWrapper>

      <TimePickerField
        label="زمان"
        value={value.time}
        onChange={(time) => onChange({ ...value, time })}
      />
    </>
  );
}
