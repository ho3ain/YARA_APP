import React, { useEffect, useRef } from "react";
import { IntervalEditor } from "../shared/IntervalEditor";
import { IntervalPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";
import { ReminderFieldWrapper } from "../ui/fields/ReminderFieldWrapper";
import { TimePickerField } from "../ui/fields/TimePickerField";
import { isValidTime } from "../utils/validation.helpers";

export function IntervalForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<IntervalPattern>) {
  const valid = value.everyHours > 0 && isValidTime(value.startTime);
  const onValidationChangeRef = useRef(onValidationChange);
  useEffect(() => {
    onValidationChangeRef.current = onValidationChange;
  });

  useEffect(() => {
    onValidationChangeRef.current?.(valid);
  }, [valid]);

  return (
    <>
      <TimePickerField
        label="شروع از ساعت"
        value={value.startTime}
        onChange={(startTime) => onChange({ ...value, startTime })}
      />

      <IntervalEditor
        value={value.everyHours}
        onChange={(everyHours) => onChange({ ...value, everyHours })}
      />
    </>
  );
}
