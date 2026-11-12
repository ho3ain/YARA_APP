import React, { useEffect, useRef } from "react";
import { TwiceDailyPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";
import { ReminderFieldWrapper } from "../ui/fields/ReminderFieldWrapper";
import { TimePickerField } from "../ui/fields/TimePickerField";
import { isValidTime } from "../utils/validation.helpers";

/** Morning and evening dose; defaults are 08:00 / 20:00 until changed. */
export function TwiceDailyForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<TwiceDailyPattern>) {
  const times: string[] = [value.times?.[0] ?? "08:00", value.times?.[1] ?? "20:00"];
  const valid = times.every(isValidTime);
  const onValidationChangeRef = useRef(onValidationChange);
  useEffect(() => {
    onValidationChangeRef.current = onValidationChange;
  });

  useEffect(() => {
    onValidationChangeRef.current?.(valid);
  }, [valid]);

  const setTime = (index: number, time: string) => {
    const next = [...times];
    next[index] = time;
    onChange({ ...value, times: next as TwiceDailyPattern["times"] });
  };

  return (
    <>
      <ReminderFieldWrapper label="زمان اول">
        <TimePickerField value={times[0]} onChange={(time) => setTime(0, time)} />
      </ReminderFieldWrapper>

      <ReminderFieldWrapper label="زمان دوم">
        <TimePickerField value={times[1]} onChange={(time) => setTime(1, time)} />
      </ReminderFieldWrapper>
    </>
  );
}
