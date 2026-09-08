import React from "react";
import { OnceDailyForm } from "./patterns/OnceDailyForm";
import { TwiceDailyForm } from "./patterns/TwiceDailyForm";
import { WeekdaysForm } from "./patterns/WeekdaysForm";
import { ReminderPattern } from "./types/pattern.types";

type Props = {
  /**
   * A fully-structured pattern opens its editing form. A bare pattern *name*
   * renders nothing — callers map the draft into a structured pattern via
   * `utils/draftPatternMapping.ts` (PD-03) before rendering this component.
   */
  pattern?: ReminderPattern | string;
  /**
   * Only invoked for structured patterns (the only case that renders a form).
   * Optional because a bare pattern *name* renders nothing, so a caller that
   * only has the draft's pattern name has no edits to receive yet.
   */
  onChange?: (pattern: ReminderPattern) => void;
  onValidationChange?: (isValid: boolean) => void;
};

export function PatternFormRenderer({
  pattern,
  onChange,
  onValidationChange,
}: Props) {
  // A string is a pattern *name* without form state; only structured patterns
  // can drive the forms below.
  if (typeof pattern === "string" || !pattern) {
    return null;
  }

  if (!onChange) {
    return null;
  }

  switch (pattern.type) {
    case "onceDaily":
      return (
        <OnceDailyForm
          value={pattern}
          onChange={onChange}
          onValidationChange={onValidationChange}
        />
      );

    case "twiceDaily":
      return (
        <TwiceDailyForm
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
