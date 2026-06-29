import React, { useEffect } from "react";
import { IntervalEditor } from "../shared/IntervalEditor";
import { IntervalPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";
import { ReminderFieldWrapper } from "../ui/fields/ReminderFieldWrapper";
import { TimePickerField } from "../ui/fields/TimePickerField";

export function IntervalForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<IntervalPattern>) {
  const valid = value.everyHours > 0 && !!value.startTime;

  useEffect(() => {
    onValidationChange?.(valid);
  }, [valid]);

  return (
    <>
      <ReminderFieldWrapper label="شروع از ساعت">
        <TimePickerField
          value={value.startTime}
          onPress={() =>
            onChange({
              ...value,
              startTime: "08:00",
            })
          }
        />
      </ReminderFieldWrapper>

      <IntervalEditor
        value={value.everyHours}
        onChange={(n) =>
          onChange({
            ...value,
            everyHours: n,
          })
        }
      />
    </>
  );
}
