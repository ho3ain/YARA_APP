import { ReminderDraft } from "../types/reminderDraft.types";

export type ReminderValidationResult = {
  valid: boolean;
  errors: string[];
};

export function validateReminderDraft(
  draft: ReminderDraft,
): ReminderValidationResult {
  const errors: string[] = [];

  if (!draft.pattern) {
    errors.push("pattern_required");
  }

  if (!draft.startDate) {
    errors.push("start_date_required");
  }

  if (!draft.schedule) {
    errors.push("schedule_required");
  }

  if (draft.pattern === "weekly") {
    if (!draft.schedule?.daysOfWeek?.length) {
      errors.push("weekday_required");
    }
  }

  if (draft.pattern === "interval") {
    if (!draft.schedule?.intervalHours) {
      errors.push("interval_required");
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
