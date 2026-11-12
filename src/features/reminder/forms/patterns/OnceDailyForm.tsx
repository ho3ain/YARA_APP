import React, { useEffect, useRef } from "react";
import { OnceDailyPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";
import { TimePickerField } from "../ui/fields/TimePickerField";
import { isValidTime } from "../utils/validation.helpers";

/** One dose a day: the time is written back exactly as the dialog produced it. */
export function OnceDailyForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<OnceDailyPattern>) {
  const isValid = isValidTime(value.time);
  const onValidationChangeRef = useRef(onValidationChange);
  useEffect(() => {
    onValidationChangeRef.current = onValidationChange;
  });

  useEffect(() => {
    onValidationChangeRef.current?.(isValid);
  }, [isValid]);

  return (
    <TimePickerField
      label="زمان مصرف"
      value={value.time}
      error={!isValid ? "زمان معتبری انتخاب کنید" : undefined}
      hint="ساعتی که هر روز دارو مصرف می‌شود"
      onChange={(time) => onChange({ ...value, time })}
    />
  );
}
