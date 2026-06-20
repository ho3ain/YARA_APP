export type MedicationStatus = "active" | "expiring" | "finished";

export interface ScheduleEntry {
  id: string;
  time: string; // "08:00"
  doseLabel: string; // "1 قرص"
  taken?: boolean;
}

export interface MedicationHistoryEntry {
  id: string;
  dateLabel: string; // امروز، دیروز
  time: string;
  taken: boolean;
}

export interface MedicationDetailModel {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  status: MedicationStatus;
  nextDoseLabel: string;
  remainingStock: number;
  remainingDays: number;
  stockPercent: number; // 0-100
  schedule: ScheduleEntry[];
  history: MedicationHistoryEntry[];
}
