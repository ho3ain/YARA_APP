import React, { useEffect } from "react";
import { TimeListEditor } from "../shared/TimeListEditor";
import { TimesPerDayPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";

export function TimesPerDayForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<TimesPerDayPattern>) {
  const valid = value.times.length > 0;

  useEffect(() => {
    onValidationChange?.(valid);
  }, [valid]);

  return (
    <TimeListEditor times={value.times} onChange={(times) => onChange({ ...value, times })} />
  );
}
