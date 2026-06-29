import React from "react";
import { OnceDailyForm } from "./patterns/OnceDailyForm";
import { WeekdaysForm } from "./patterns/WeekdaysForm";
import { ReminderPattern } from "./types/pattern.types";

type Props = {
  pattern: ReminderPattern;
  onChange: (pattern: ReminderPattern) => void;
  onValidationChange?: (isValid: boolean) => void;
};

export function PatternFormRenderer({
  pattern,
  onChange,
  onValidationChange,
}: Props) {
  switch (pattern.type) {
    case "onceDaily":
      return (
        <OnceDailyForm
          value={pattern}
          onChange={onChange}
          onValidationChange={onValidationChange}
        />
      );

    case "weekdays":
      return (
        <WeekdaysForm
          value={pattern}
          onChange={onChange}
          onValidationChange={onValidationChange}
        />
      );

    default:
      return null;
  }
}
