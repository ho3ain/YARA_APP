import { MedicationMasterItem } from "@/src/features/treatment/constants/medicationMasterData";

export type MedicationDetails = {
  medicationId?: string;
  medicationName?: string;
  genericName?: string;
  type?: string;

  unit?: string;
  unitLabel?: string;

  dose?: number;
  perReminderQuantity?: number;

  currentStock?: number;
  lowStockThreshold?: number;
};

export type MedicationSearchResult = MedicationMasterItem;
