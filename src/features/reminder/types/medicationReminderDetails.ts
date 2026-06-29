export type ReminderFrequencyType =
  | "on_demand"
  | "once_daily"
  | "twice_daily"
  | "more_options";

export type MedicationReminderDetails = {
  startDate?: string;

  time?: string;

  dose: number;

  unitLabel?: string;
};
