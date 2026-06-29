import React, { useEffect } from "react";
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

  useEffect(() => {
    onValidationChange?.(valid);
  }, [valid]);

  return (
    <>
      <IntervalEditor
        label="روزهای مصرف"
        value={value.onDays}
        onChange={(v) =>
          onChange({
            ...value,
            onDays: v,
          })
        }
      />

      <IntervalEditor
        label="روزهای توقف"
        value={value.offDays}
        onChange={(v) =>
          onChange({
            ...value,
            offDays: v,
          })
        }
      />

      <TimeListEditor
        times={value.times}
        onAdd={() =>
          onChange({
            ...value,
            times: [...value.times, "08:00"],
          })
        }
        onEdit={() => {}}
        onRemove={(i) =>
          onChange({
            ...value,
            times: value.times.filter((_, x) => x !== i),
          })
        }
      />
    </>
  );
}
