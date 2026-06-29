import { useReminderDraftStore } from "../../../state/reminderDraftStore";
import { MedicationDetails } from "../types/medicationReminder.types";

export function useMedicationDraft() {
  const { draft, setMedicationDetails } = useReminderDraftStore();

  const medication = draft.medicationDetails as MedicationDetails | undefined;

  const updateMedication = (partial: Partial<MedicationDetails>) => {
    setMedicationDetails({
      ...medication,
      ...partial,
    });
  };

  return {
    medication,
    updateMedication,
  };
}
