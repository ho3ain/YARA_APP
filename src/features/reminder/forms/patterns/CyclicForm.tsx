import React, { useEffect, useRef } from "react";
import { IntervalEditor } from "../shared/IntervalEditor";
import { TimeListEditor } from "../shared/TimeListEditor";
import { CyclicPattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";

export function CyclicForm({
  value,
  onChange,
  onValidationChange,
}: PatternFormProps<CyclicPattern>) {
  const valid = value.onDays > 0 && value.times.length > 0;
  const onValidationChangeRef = useRef(onValidationChange);
  useEffect(() => {
    onValidationChangeRef.current = onValidationChange;
  });

  useEffect(() => {
    onValidationChangeRef.current?.(valid);
  }, [valid]);

  return (
    <>
      <IntervalEditor
        label="روزهای مصرف"
        value={value.onDays}
        onChange={(onDays) => onChange({ ...value, onDays })}
      />

      <IntervalEditor
        label="روزهای توقف"
        value={value.offDays}
        onChange={(offDays) => onChange({ ...value, offDays })}
      />

      <TimeListEditor
        times={value.times}
        onChange={(times) => onChange({ ...value, times })}
      />
    </>
  );
}
