import { MedicationReminderDetails } from "../types/medicationReminderDetails";

export function buildMedicationReminderSummary(
  details: MedicationReminderDetails,
) {
  return {
    dose: details.dose,
    time: details.time,
    startDate: details.startDate,
  };
}
