import React, { useEffect } from "react";
import { TwiceDailyPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";
import { ReminderFieldWrapper } from "../ui/fields/ReminderFieldWrapper";
import { TimePickerField } from "../ui/fields/TimePickerField";

export function TwiceDailyForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<TwiceDailyPattern>) {
  const valid = value.times.length === 2;

  useEffect(() => {
    onValidationChange?.(valid);
  }, [valid]);

  return (
    <>
      <ReminderFieldWrapper label="زمان اول">
        <TimePickerField
          value={value.times[0]}
          onPress={() =>
            onChange({
              ...value,
              times: ["08:00", value.times[1]],
            })
          }
        />
      </ReminderFieldWrapper>

      <ReminderFieldWrapper label="زمان دوم">
        <TimePickerField
          value={value.times[1]}
          onPress={() =>
            onChange({
              ...value,
              times: [value.times[0], "20:00"],
            })
          }
        />
      </ReminderFieldWrapper>
    </>
  );
}
