import { ReminderDraft } from "../types/reminderDraft.types";

export type ReminderReviewSummary = {
  medication?: string;
  dose?: number;
  unit?: string;
  pattern?: string;
  startDate?: string;
  times: { hour: number; minute: number }[];
};

export function buildReviewSummary(
  draft: ReminderDraft,
): ReminderReviewSummary {
  return {
    medication: draft.medicationDetails?.medicationName,

    dose: draft.medicationDetails?.dose,

    unit: draft.medicationDetails?.unitLabel,

    pattern: draft.pattern,

    startDate: draft.startDate,

    times: draft.schedule?.times ?? [],
  };
}
