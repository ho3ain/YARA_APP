import React, { useEffect } from "react";
import { OnceDailyPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";
import { ReminderFieldWrapper } from "../ui/fields/ReminderFieldWrapper";
import { TimePickerField } from "../ui/fields/TimePickerField";
import { isValidTime } from "../utils/validation.helpers";

export function OnceDailyForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<OnceDailyPattern>) {
  const isValid = isValidTime(value.time);

  useEffect(() => {
    onValidationChange?.(isValid);
  }, [isValid]);

  return (
    <ReminderFieldWrapper
      label="زمان مصرف"
      error={!isValid ? "زمان را انتخاب کنید" : undefined}
    >
      <TimePickerField
        value={value.time}
        onPress={() => onChange({ ...value, time: "08:00" })}
      />
    </ReminderFieldWrapper>
  );
}
