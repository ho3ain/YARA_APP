import { ReminderDraft } from "../types/reminderDraft.types";

export type ReminderValidationResult = {
  valid: boolean;
  errors: string[];
};

export function validateReminderDraft(
  draft: ReminderDraft,
): ReminderValidationResult {
  const errors: string[] = [];

  if (!draft.targetType) {
    errors.push("target_required");
  }

  // The review must never be able to "succeed" without a target to create.
  // (The medication content-slot entry previously reached this flow with no
  // medication details at all; validation now closes that fake-success path
  // for every target, not only medication.)
  if (draft.targetType === "medication") {
    if (!draft.medicationDetails?.medicationName?.trim()) {
      errors.push("medication_required");
    } else if (
      !draft.medicationDetails.isCustom &&
      !draft.medicationDetails.medicationId
    ) {
      errors.push("medication_required");
    }
  } else if (draft.targetType === "measurement") {
    if (!draft.measurementDetails?.definitionId) {
      errors.push("measurement_required");
    }
  } else if (draft.targetType === "activity") {
    if (!draft.activityDetails?.templateId && !draft.activityDetails?.customName?.trim()) {
      errors.push("activity_required");
    }
  } else if (draft.targetType === "mood") {
    if (!draft.symptomDetails?.symptomId) {
      errors.push("symptom_required");
    }
  }

  if (!draft.pattern) {
    errors.push("pattern_required");
  }

  if (!draft.startDate) {
    errors.push("start_date_required");
  }

  if (!draft.schedule) {
    errors.push("schedule_required");
  } else if (
    draft.pattern === "daily" ||
    draft.pattern === "everyXDays" ||
    draft.pattern === "onceDaily" ||
    draft.pattern === "twiceDaily" ||
    draft.pattern === "weekly"
  ) {
    const times = draft.schedule.times ?? [];
    const expected =
      draft.pattern === "twiceDaily" ? 2 : draft.pattern === "onceDaily" ? 1 : null;
    const keys = times.map((t) => `${t?.hour}:${t?.minute}`);
    const malformed = times.some(
      (t) =>
        !t ||
        !Number.isInteger(t.hour) ||
        !Number.isInteger(t.minute) ||
        t.hour < 0 ||
        t.hour > 23 ||
        t.minute < 0 ||
        t.minute > 59,
    );
    if (
      (expected !== null && times.length !== expected) ||
      (expected === null && times.length < 1) ||
      (draft.targetType === "measurement" && times.length > 24) ||
      malformed ||
      new Set(keys).size !== keys.length
    ) {
      errors.push("times_invalid");
    }
  }

  if (draft.pattern === "none" && draft.targetType !== "measurement") errors.push("pattern_unsupported");
  if (draft.pattern === "everyXDays" && (!Number.isInteger(draft.schedule?.everyXDays) || (draft.schedule?.everyXDays ?? 0) < 2 || (draft.schedule?.everyXDays ?? 0) > 365 || draft.targetType !== "measurement")) {
    errors.push("interval_days_invalid");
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
