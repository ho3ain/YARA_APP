import React, { useEffect, useRef } from "react";
import { TimeListEditor } from "../shared/TimeListEditor";
import { TimesPerDayPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";

export function TimesPerDayForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<TimesPerDayPattern>) {
  const valid = value.times.length > 0;
  const onValidationChangeRef = useRef(onValidationChange);
  useEffect(() => {
    onValidationChangeRef.current = onValidationChange;
  });

  useEffect(() => {
    onValidationChangeRef.current?.(valid);
  }, [valid]);

  return (
    <TimeListEditor times={value.times} onChange={(times) => onChange({ ...value, times })} />
  );
}
